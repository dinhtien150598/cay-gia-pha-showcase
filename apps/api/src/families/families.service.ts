import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ChangeRequestStatus,
  ChangeRequestType,
  Prisma,
  RelationshipType,
  Role,
  RsvpStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { MAILER, Mailer } from '../notifications/mailer';
import {
  CreateEventDto,
  CreatePersonDto,
  CreateRelationshipDto,
  UpdateEventDto,
  UpdatePersonDto,
} from './dto';
import { expandOccurrences } from '../libs/occurrence';
import { saveToUploads } from '../libs/uploads';
import { findDuplicateGroups, findSimilar } from '../libs/dedupe';
import type {
  CalendarResponse,
  DuplicatesResponse,
  FamilyWithRole,
  MembersResponse,
  SubtreeResponse,
} from '@cay-gia-pha/shared';

// Giới hạn an toàn số người tải một lần cho cây (khác với số đời — xem subtree()).
const SUBTREE_NODE_LIMIT = 1500;
// Người sống: ẩn chi tiết riêng tư với vai trò MEMBER (quy tắc 1 & 5 trong CLAUDE.md).
const LIVING_PRIVATE_FIELDS = { birthDate: true, hometown: true, biography: true } as const;
type PersonRecord = { isLiving: boolean } & Record<string, unknown>;
function sanitizeLivingPerson<T extends PersonRecord>(person: T, role: Role) {
  if (!person.isLiving || role !== Role.MEMBER) return person;
  return {
    ...person,
    ...Object.fromEntries(Object.keys(LIVING_PRIVATE_FIELDS).map((k) => [k, null])),
  };
}
@Injectable()
export class GenealogyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Inject(MAILER) private readonly mailer: Mailer,
  ) {}
  private audit(
    familyId: string,
    actorId: string,
    action: string,
    entityType: string,
    entityId: string,
    metadata?: Record<string, unknown>,
  ) {
    return this.prisma.auditLog.create({
      data: {
        familyId,
        actorId,
        action,
        entityType,
        entityId,
        metadata: (metadata ?? undefined) as never,
      },
    });
  }
  async listFamilies(userId: string): Promise<FamilyWithRole[]> {
    const families = await this.prisma.family.findMany({
      where: { memberships: { some: { userId } } },
      orderBy: { createdAt: 'asc' },
      include: { memberships: { where: { userId }, select: { role: true } } },
    });
    return families.map(({ memberships, ...family }) => ({
      ...family,
      createdAt: family.createdAt.toISOString(),
      myRole: memberships[0]?.role ?? Role.MEMBER,
    }));
  }
  async updateFamily(actor: { sub: string }, familyId: string, dto: { name: string }) {
    await this.assertFamilyRole(actor.sub, familyId, [Role.ADMIN]);
    const updated = await this.prisma.family.update({
      where: { id: familyId },
      data: { name: dto.name.trim() },
    });
    await this.audit(familyId, actor.sub, 'FAMILY_UPDATED', 'Family', familyId, {
      name: dto.name.trim(),
    });
    return updated;
  }
  async createFamily(userId: string, dto: { name: string; slug?: string }) {
    const slug =
      dto.slug ||
      dto.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-');
    return this.prisma.family.create({
      data: { name: dto.name.trim(), slug, memberships: { create: { userId, role: Role.ADMIN } } },
    });
  }
  async createPerson(actor: { sub: string }, familyId: string, dto: CreatePersonDto) {
    const person = await this.prisma.person.create({
      data: {
        ...dto,
        familyId,
        birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
        deathDate: dto.deathDate ? new Date(dto.deathDate) : undefined,
      },
    });
    await this.audit(familyId, actor.sub, 'PERSON_CREATED', 'Person', person.id, {
      fullName: person.fullName,
    });
    return person;
  }
  async listPersons(userId: string, familyId: string) {
    const role = (await this.assertMemberExists(userId, familyId)).role;
    return (
      await this.prisma.person.findMany({ where: { familyId }, orderBy: { fullName: 'asc' } })
    ).map((p) => sanitizeLivingPerson(p, role));
  }
  // Nhóm người nghi trùng (tên giống hệt hoặc cùng năm sinh + tên lệch ≤2) — Giai đoạn 3.
  async duplicates(userId: string, familyId: string): Promise<DuplicatesResponse> {
    await this.assertMemberExists(userId, familyId);
    const persons = await this.prisma.person.findMany({
      where: { familyId },
      orderBy: { fullName: 'asc' },
    });
    const wire = persons.map((p) => ({
      ...p,
      birthDate: p.birthDate?.toISOString() ?? null,
      deathDate: p.deathDate?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    }));
    return { groups: findDuplicateGroups(wire) };
  }
  // Gợi ý trùng khi đang nhập form thêm người.
  async similar(userId: string, familyId: string, name: string, birthDate?: string) {
    const role = (await this.assertMemberExists(userId, familyId)).role;
    const persons = await this.prisma.person.findMany({ where: { familyId } });
    const wire = persons.map((p) => ({
      ...p,
      birthDate: p.birthDate?.toISOString() ?? null,
      deathDate: p.deathDate?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    }));
    return findSimilar(wire, { fullName: name, birthDate }).map((p) =>
      sanitizeLivingPerson(p, role),
    );
  }
  async getPerson(userId: string, id: string) {
    const person = await this.prisma.person.findUnique({
      where: { id },
      include: {
        relationshipsFrom: { include: { toPerson: true } },
        relationshipsTo: { include: { fromPerson: true } },
      },
    });
    if (!person) throw new NotFoundException('Không tìm thấy người này.');
    const role = (await this.assertMemberExists(userId, person.familyId)).role;
    // Sanitize cả người trong quan hệ — MEMBER không được thấy thông tin riêng tư của người sống qua hồ sơ người thân.
    return sanitizeLivingPerson(
      {
        ...person,
        relationshipsFrom: person.relationshipsFrom.map((r) => ({
          ...r,
          toPerson: sanitizeLivingPerson(r.toPerson, role),
        })),
        relationshipsTo: person.relationshipsTo.map((r) => ({
          ...r,
          fromPerson: sanitizeLivingPerson(r.fromPerson, role),
        })),
      },
      role,
    );
  }
  async updatePerson(actor: { sub: string }, id: string, dto: UpdatePersonDto) {
    const person = await this.prisma.person.findUnique({ where: { id } });
    if (!person) throw new NotFoundException('Không tìm thấy người này.');
    await this.assertFamilyRole(actor.sub, person.familyId, [Role.ADMIN, Role.EDITOR]);
    const updated = await this.prisma.person.update({
      where: { id },
      data: {
        ...dto,
        birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
        deathDate: dto.deathDate ? new Date(dto.deathDate) : undefined,
      },
    });
    await this.audit(person.familyId, actor.sub, 'PERSON_UPDATED', 'Person', id, {
      fullName: updated.fullName,
    });
    return updated;
  }
  async createRelationship(actor: { sub: string }, dto: CreateRelationshipDto) {
    if (dto.fromPersonId === dto.toPersonId)
      throw new BadRequestException('Một người không thể có quan hệ với chính mình.');
    const people = await this.prisma.person.findMany({
      where: { id: { in: [dto.fromPersonId, dto.toPersonId] }, familyId: dto.familyId },
    });
    if (people.length !== 2) throw new BadRequestException('Hai người phải cùng thuộc dòng họ.');
    const relationship = await this.prisma.relationship.create({ data: dto });
    await this.audit(
      dto.familyId,
      actor.sub,
      'RELATIONSHIP_CREATED',
      'Relationship',
      relationship.id,
      { type: dto.type },
    );
    return relationship;
  }
  // Cây chỉ tải theo 1 người gốc + số thế hệ (quy tắc 4). BFS hai chiều để gom cả cha mẹ/vợ chồng/con.
  // Gia phả có thể sâu 20+ đời: giới hạn an toàn là SỐ NGƯỜI (SUBTREE_NODE_LIMIT) chứ không phải độ sâu —
  // vượt limit thì dừng và trả truncated=true để UI báo "cây còn nữa", không treo máy.
  async subtree(userId: string, rootId: string, depth: number): Promise<SubtreeResponse> {
    const root = await this.prisma.person.findUnique({ where: { id: rootId } });
    if (!root) throw new NotFoundException('Không tìm thấy người này.');
    const role = (await this.assertMemberExists(userId, root.familyId)).role;
    const ids = new Set([rootId]);
    let frontier = [rootId];
    let truncated = false;
    for (let level = 0; level < depth && frontier.length; level++) {
      if (ids.size >= SUBTREE_NODE_LIMIT) {
        truncated = true;
        break;
      }
      const links = await this.prisma.relationship.findMany({
        where: {
          familyId: root.familyId,
          OR: [{ fromPersonId: { in: frontier } }, { toPersonId: { in: frontier } }],
        },
      });
      frontier = [
        ...new Set(
          links
            .flatMap((link) => [link.fromPersonId, link.toPersonId])
            .filter((id) => !ids.has(id)),
        ),
      ];
      frontier.forEach((id) => ids.add(id));
      if (ids.size >= SUBTREE_NODE_LIMIT) truncated = true;
    }
    const personIds = [...ids];
    const [rawPersons, rawRelationships] = await Promise.all([
      // ORDER BY bắt buộc: không có thì Postgres trả theo thứ tự vật lý — sau một UPDATE
      // (sửa hồ sơ) thứ tự có thể đổi → dagre xếp lại → anh em nhảy vị trí (bug owner gặp).
      // Xếp theo ngày sinh = con cả trái, con thứ phải theo gia phả truyền thống.
      this.prisma.person.findMany({
        where: { id: { in: personIds } },
        orderBy: [{ birthDate: 'asc' }, { fullName: 'asc' }],
      }),
      this.prisma.relationship.findMany({
        where: {
          familyId: root.familyId,
          fromPersonId: { in: personIds },
          toPersonId: { in: personIds },
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    ]);
    // Serialize đúng contract SubtreeResponse (ngày = ISO string như trên wire).
    const persons = rawPersons.map((p) => {
      const safe = sanitizeLivingPerson(p, role);
      return {
        ...safe,
        birthDate: safe.birthDate ? safe.birthDate.toISOString() : null,
        deathDate: safe.deathDate ? safe.deathDate.toISOString() : null,
        createdAt: safe.createdAt.toISOString(),
        updatedAt: safe.updatedAt.toISOString(),
      };
    });
    const relationships = rawRelationships.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    }));
    return { rootId, persons, relationships, truncated };
  }
  async createEvent(actor: { sub: string }, familyId: string, dto: CreateEventDto) {
    const { calendarRule, ...data } = dto;
    const event = await this.prisma.$transaction(async (tx) => {
      const created = await tx.event.create({
        data: {
          ...data,
          familyId,
          startsAt: new Date(data.startsAt),
          endsAt: data.endsAt ? new Date(data.endsAt) : undefined,
          ...(calendarRule ? { calendarRule: { create: calendarRule } } : {}),
        },
        include: { calendarRule: true },
      });
      return created;
    });
    await this.audit(familyId, actor.sub, 'EVENT_CREATED', 'Event', event.id, {
      title: event.title,
      type: event.type,
      ...(calendarRule
        ? { rule: `${calendarRule.kind} ${calendarRule.day}/${calendarRule.month}` }
        : {}),
    });
    return event;
  }
  async updateEvent(
    actor: { sub: string },
    familyId: string,
    eventId: string,
    dto: UpdateEventDto,
  ) {
    const event = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!event || event.familyId !== familyId)
      throw new NotFoundException('Không tìm thấy sự kiện.');
    await this.assertFamilyRole(actor.sub, familyId, [Role.ADMIN, Role.EDITOR]);
    const { calendarRule, ...data } = dto;
    const updated = await this.prisma.$transaction(async (tx) =>
      tx.event.update({
        where: { id: eventId },
        data: {
          ...data,
          startsAt: data.startsAt ? new Date(data.startsAt) : undefined,
          endsAt: data.endsAt ? new Date(data.endsAt) : undefined,
          // Rule 1-1 với event: gửi kèm thì upsert.
          ...(calendarRule
            ? { calendarRule: { upsert: { create: calendarRule, update: calendarRule } } }
            : {}),
        },
        include: { calendarRule: true },
      }),
    );
    await this.audit(familyId, actor.sub, 'EVENT_UPDATED', 'Event', eventId, {
      title: updated.title,
    });
    return updated;
  }
  // Lịch: mở rộng event (kể cả annual theo rule ÂL/DL) + sinh nhật/giỗ từ hồ sơ thành các ngày cụ thể.
  // Trả về đúng contract CalendarResponse của @cay-gia-pha/shared (date là ISO string như trên wire).
  async calendar(userId: string, familyId: string, days: number): Promise<CalendarResponse> {
    await this.assertMemberExists(userId, familyId);
    const [events, persons, participants] = await Promise.all([
      this.prisma.event.findMany({ where: { familyId }, include: { calendarRule: true } }),
      this.prisma.person.findMany({
        where: { familyId },
        select: { id: true, fullName: true, birthDate: true, deathDate: true, isLiving: true },
      }),
      this.prisma.eventParticipant.findMany({ where: { userId, event: { familyId } } }),
    ]);
    const occurrences = expandOccurrences({
      events,
      persons,
      fromDate: new Date(),
      days: Math.min(Math.max(days, 1), 180),
    });
    const myRsvp = Object.fromEntries(participants.map((p) => [p.eventId, p.status]));
    return {
      occurrences: occurrences.map((o) => ({ ...o, date: o.date.toISOString() })),
      myRsvp: myRsvp as CalendarResponse['myRsvp'],
    };
  }
  async listEvents(userId: string, familyId: string) {
    await this.assertMemberExists(userId, familyId);
    return this.prisma.event.findMany({
      where: { familyId },
      orderBy: { startsAt: 'asc' },
      include: { calendarRule: true, participants: true },
    });
  }
  async createInvitation(actor: { sub: string }, familyId: string, email: string, role: Role) {
    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family) throw new NotFoundException('Không tìm thấy dòng họ.');
    const familyName = family.name;
    const invitation = await this.prisma.$transaction(async (tx) => {
      const created = await tx.invitation.create({
        data: {
          familyId,
          invitedById: actor.sub,
          email: email.toLowerCase(),
          role,
          token: crypto.randomUUID(),
          expiresAt: new Date(Date.now() + 604800000),
        },
      });
      await tx.auditLog.create({
        data: {
          familyId,
          actorId: actor.sub,
          action: 'INVITATION_CREATED',
          entityType: 'Invitation',
          entityId: created.id,
          metadata: { email, role },
        },
      });
      return created;
    });
    // Gửi email lời mời (Mailpit ở dev). Lỗi email không hủy lời mời — ADMIN có thể xem token trong danh sách.
    let emailSent = false;
    try {
      const webOrigin = this.configService.get('WEB_ORIGIN') ?? 'http://localhost:3000';
      const roleLabel =
        role === Role.ADMIN ? 'Quản trị' : role === Role.EDITOR ? 'Biên tập' : 'Thành viên';
      const link = `${webOrigin}/invite?token=${invitation.token}`;
      await this.mailer.send({
        to: invitation.email,
        subject: `Lời mời tham gia ${familyName} trên Cây Gia Phả`,
        text: `Bạn được mời tham gia "${familyName}" với vai trò ${roleLabel}. Link có hạn 7 ngày: ${link}`,
        html: `<p>Bạn được mời tham gia <strong>${familyName}</strong> với vai trò <strong>${roleLabel}</strong>.</p><p>Nhấn vào đường dẫn để tạo tài khoản (hạn 7 ngày):</p><p><a href="${link}">${link}</a></p><p>— Cây Gia Phả</p>`,
      });
      emailSent = true;
    } catch (error) {
      console.error(`Gửi email lời mời tới ${invitation.email} lỗi:`, (error as Error).message);
    }
    return { ...invitation, emailSent };
  }
  listInvitations(familyId: string) {
    return this.prisma.invitation.findMany({
      where: { familyId },
      orderBy: { createdAt: 'asc' },
      take: 50,
      include: { invitedBy: { select: { displayName: true } } },
    });
  }
  async revokeInvitation(actor: { sub: string }, familyId: string, id: string) {
    const invitation = await this.prisma.invitation.findUnique({ where: { id } });
    if (!invitation || invitation.familyId !== familyId)
      throw new NotFoundException('Không tìm thấy lời mời.');
    if (invitation.status !== 'PENDING')
      throw new BadRequestException('Lời mời này đã được xử lý.');
    const updated = await this.prisma.invitation.update({
      where: { id },
      data: { status: 'REVOKED' },
    });
    await this.audit(familyId, actor.sub, 'INVITATION_REVOKED', 'Invitation', id, {
      email: invitation.email,
    });
    return updated;
  }
  async listMembers(userId: string, familyId: string): Promise<MembersResponse> {
    await this.assertMemberExists(userId, familyId);
    return this.prisma.membership.findMany({
      where: { familyId },
      orderBy: { id: 'asc' },
      include: { user: { select: { id: true, email: true, displayName: true } } },
    });
  }
  async updateMemberRole(
    actor: { sub: string },
    familyId: string,
    membershipId: string,
    role: Role,
  ) {
    const membership = await this.prisma.membership.findUnique({ where: { id: membershipId } });
    if (!membership || membership.familyId !== familyId)
      throw new NotFoundException('Không tìm thấy thành viên.');
    if (membership.userId === actor.sub)
      throw new ForbiddenException('Không thể đổi vai trò của chính mình.');
    const updated = await this.prisma.membership.update({
      where: { id: membershipId },
      data: { role },
    });
    await this.audit(familyId, actor.sub, 'MEMBER_ROLE_UPDATED', 'Membership', membershipId, {
      role,
    });
    return updated;
  }
  // Upload ảnh hồ sơ: validate loại/kích thước ở controller, lưu uploads/ và trả URL tĩnh.
  async setAvatar(
    actor: { sub: string },
    familyId: string,
    personId: string,
    filename: string,
    buffer: Buffer,
  ) {
    const person = await this.prisma.person.findUnique({ where: { id: personId } });
    if (!person || person.familyId !== familyId)
      throw new NotFoundException('Không tìm thấy người này.');
    const avatarUrl = await saveToUploads(`avatar-${personId}`, filename, buffer);
    const updated = await this.prisma.person.update({
      where: { id: personId },
      data: { avatarUrl },
    });
    await this.audit(familyId, actor.sub, 'PERSON_AVATAR_UPDATED', 'Person', personId, {
      avatarUrl,
    });
    return updated;
  }
  async rsvp(userId: string, eventId: string, status: RsvpStatus) {
    const event = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Không tìm thấy sự kiện.');
    await this.assertMemberExists(userId, event.familyId);
    return this.prisma.eventParticipant.upsert({
      where: { eventId_userId: { eventId, userId } },
      update: { status },
      create: { eventId, userId, status },
    });
  }
  async createChangeRequest(
    familyId: string,
    requestedById: string,
    type: ChangeRequestType,
    payload: Record<string, unknown>,
  ) {
    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family) throw new NotFoundException('Không tìm thấy dòng họ.');
    const request = await this.prisma.changeRequest.create({
      data: { familyId, requestedById, type, payload: payload as never },
    });
    await this.audit(familyId, requestedById, 'CHANGE_REQUESTED', 'ChangeRequest', request.id, {
      type,
    });
    return request;
  }
  async listChangeRequests(userId: string, familyId: string) {
    const { role } = await this.assertMemberExists(userId, familyId);
    return this.prisma.changeRequest.findMany({
      where: role === Role.MEMBER ? { familyId, requestedById: userId } : { familyId },
      orderBy: { createdAt: 'asc' },
      include: { requestedBy: { select: { displayName: true } } },
    });
  }
  async reviewChangeRequest(id: string, reviewerId: string, approve: boolean, note?: string) {
    const request = await this.prisma.changeRequest.findUniqueOrThrow({ where: { id } });
    if (request.status !== ChangeRequestStatus.PENDING)
      throw new BadRequestException('Đề xuất này đã được xử lý.');
    if (approve)
      await this.applyChangeRequest(
        request.familyId,
        request.type,
        request.payload as Prisma.JsonObject,
      );
    const result = await this.prisma.changeRequest.update({
      where: { id },
      data: {
        status: approve ? ChangeRequestStatus.APPROVED : ChangeRequestStatus.REJECTED,
        reviewedById: reviewerId,
        reviewNote: note,
        reviewedAt: new Date(),
      },
    });
    await this.audit(
      request.familyId,
      reviewerId,
      approve ? 'CHANGE_APPROVED' : 'CHANGE_REJECTED',
      'ChangeRequest',
      id,
    );
    return result;
  }
  // Duyệt xong phải áp dụng payload, không chỉ đổi status. familyId lấy từ request, không tin payload.
  private async applyChangeRequest(
    familyId: string,
    type: ChangeRequestType,
    payload: Prisma.JsonObject,
  ) {
    if (type === ChangeRequestType.PERSON_CREATE) {
      // MEMBER đề xuất "thêm con/vợ chồng của X" — payload kèm relationTo/relationType, duyệt xong tạo cả quan hệ.
      const { relationTo, relationType, ...dto } = payload as unknown as {
        relationTo?: string;
        relationType?: RelationshipType;
      } & CreatePersonDto;
      const person = await this.prisma.person.create({
        data: {
          ...dto,
          familyId,
          birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
          deathDate: dto.deathDate ? new Date(dto.deathDate) : undefined,
        },
      });
      if (relationTo) {
        const related = await this.prisma.person.findUnique({ where: { id: relationTo } });
        if (!related || related.familyId !== familyId)
          throw new BadRequestException('Người liên quan không thuộc dòng họ này.');
        await this.prisma.relationship.create({
          data: {
            familyId,
            fromPersonId: relationTo,
            toPersonId: person.id,
            type: relationType ?? RelationshipType.PARENT_CHILD,
          },
        });
      }
    } else if (type === ChangeRequestType.PERSON_UPDATE) {
      const { personId, ...data } = payload as unknown as {
        personId: string;
      } & Partial<CreatePersonDto>;
      const person = await this.prisma.person.findUnique({ where: { id: personId } });
      if (!person || person.familyId !== familyId)
        throw new BadRequestException('Người cần sửa không thuộc dòng họ này.');
      await this.prisma.person.update({
        where: { id: personId },
        data: {
          ...data,
          birthDate: data.birthDate ? new Date(data.birthDate) : undefined,
          deathDate: data.deathDate ? new Date(data.deathDate) : undefined,
        },
      });
    } else if (type === ChangeRequestType.RELATIONSHIP_CREATE) {
      const dto = payload as unknown as Omit<CreateRelationshipDto, 'familyId'>;
      const people = await this.prisma.person.findMany({
        where: { id: { in: [dto.fromPersonId, dto.toPersonId] }, familyId },
      });
      if (people.length !== 2)
        throw new BadRequestException('Hai người phải cùng thuộc dòng họ này.');
      await this.prisma.relationship.create({ data: { ...dto, familyId } });
    } else throw new BadRequestException('Loại đề xuất chưa được hỗ trợ.');
  }
  async listNotifications(userId: string, unreadOnly?: boolean) {
    const where = unreadOnly ? { userId, readAt: null } : { userId };
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({ where, orderBy: { createdAt: 'asc' }, take: 50 }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    return { items, unreadCount };
  }
  async markNotificationRead(userId: string, id: string) {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { readAt: new Date() },
    });
    if (result.count === 0) throw new NotFoundException('Không tìm thấy thông báo.');
    return { updated: result.count };
  }
  async markAllNotificationsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }
  private async assertMemberExists(userId: string, familyId: string) {
    const membership = await this.prisma.membership.findUnique({
      where: { familyId_userId: { familyId, userId } },
    });
    if (!membership) throw new NotFoundException('Không tìm thấy dòng họ.');
    return membership;
  }
  // Dành cho service tự check quyền khi familyId phải tra từ dữ liệu (ví dụ person.familyId).
  private async assertFamilyRole(userId: string, familyId: string, roles: Role[]) {
    const membership = await this.assertMemberExists(userId, familyId);
    if (!roles.includes(membership.role))
      throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này.');
    return membership;
  }
}
