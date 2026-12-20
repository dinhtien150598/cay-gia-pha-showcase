import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { AuditLogResponse } from '@cay-gia-pha/shared';

// Module đọc nhật ký thay đổi. Ghi nhật ký vẫn nằm ở GenealogyService.audit()
// (và transaction trong createInvitation) — đọc/ghi tách để mỗi file một trách nhiệm.
@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}
  // Cursor pagination: lấy take+1 để biết còn trang sau, trả về nextCursor.
  async list(
    familyId: string,
    options: { take: number; cursor?: string; entityType?: string },
  ): Promise<AuditLogResponse> {
    const rows = await this.prisma.auditLog.findMany({
      where: { familyId, ...(options.entityType ? { entityType: options.entityType } : {}) },
      orderBy: { createdAt: 'desc' },
      take: options.take + 1,
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    });
    const hasMore = rows.length > options.take;
    const page = hasMore ? rows.slice(0, options.take) : rows;
    // AuditLog chỉ giữ actorId (không có relation User) — map tên người viết một lượt.
    const actorIds = [
      ...new Set(page.map((r) => r.actorId).filter((id): id is string => Boolean(id))),
    ];
    const actors = actorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, displayName: true },
        })
      : [];
    const actorById = new Map(actors.map((u) => [u.id, u]));
    return {
      items: page.map((row) => ({
        id: row.id,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        actor: row.actorId ? (actorById.get(row.actorId) ?? null) : null,
        createdAt: row.createdAt.toISOString(),
        metadata: (row.metadata as Record<string, unknown> | null) ?? null,
      })),
      nextCursor: hasMore ? page[page.length - 1].id : null,
    };
  }
}
