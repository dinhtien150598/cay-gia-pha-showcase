import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { saveToUploads, removeUpload } from '../libs/uploads';
import type { CreateSourceInput, SourceType } from '@cay-gia-pha/shared';

// Nguồn tư liệu dòng họ: văn bản, giấy tờ, truyện kể — gắn được với một người cụ thể.
@Injectable()
export class SourceService {
  constructor(private readonly prisma: PrismaService) {}
  list(familyId: string) {
    return this.prisma.source.findMany({
      where: { familyId },
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: { select: { displayName: true } },
        person: { select: { id: true, fullName: true } },
      },
    });
  }
  async create(actor: { sub: string }, familyId: string, dto: CreateSourceInput) {
    const source = await this.prisma.source.create({
      data: {
        familyId,
        title: dto.title,
        description: dto.description,
        sourceType: dto.sourceType,
        personId: dto.personId,
        createdById: actor.sub,
      },
      include: {
        createdBy: { select: { displayName: true } },
        person: { select: { id: true, fullName: true } },
      },
    });
    await this.prisma.auditLog.create({
      data: {
        familyId,
        actorId: actor.sub,
        action: 'SOURCE_CREATED',
        entityType: 'Source',
        entityId: source.id,
        metadata: { title: dto.title },
      },
    });
    return source;
  }
  async attachFile(
    actor: { sub: string },
    familyId: string,
    sourceId: string,
    filename: string,
    buffer: Buffer,
  ) {
    const source = await this.prisma.source.findFirst({ where: { id: sourceId, familyId } });
    if (!source) throw new NotFoundException('Không tìm thấy tư liệu.');
    const fileUrl = await saveToUploads(`source-${sourceId}`, filename, buffer);
    const updated = await this.prisma.source.update({ where: { id: sourceId }, data: { fileUrl } });
    await this.prisma.auditLog.create({
      data: {
        familyId,
        actorId: actor.sub,
        action: 'SOURCE_FILE_ATTACHED',
        entityType: 'Source',
        entityId: sourceId,
        metadata: { fileUrl },
      },
    });
    return updated;
  }
  async remove(actor: { sub: string }, familyId: string, sourceId: string) {
    const source = await this.prisma.source.findFirst({ where: { id: sourceId, familyId } });
    if (!source) throw new NotFoundException('Không tìm thấy tư liệu.');
    await this.prisma.source.delete({ where: { id: sourceId } });
    await removeUpload(source.fileUrl);
    await this.prisma.auditLog.create({
      data: {
        familyId,
        actorId: actor.sub,
        action: 'SOURCE_DELETED',
        entityType: 'Source',
        entityId: sourceId,
        metadata: { title: source.title },
      },
    });
    return { deleted: sourceId };
  }
}
export type { SourceType };
