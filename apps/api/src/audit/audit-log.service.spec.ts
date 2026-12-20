import { describe, expect, it, vi } from 'vitest';
import { AuditLogService } from './audit-log.service';

function makePrisma() {
  return {
    auditLog: {
      findMany: vi.fn(async () => [
        {
          id: 'a1',
          action: 'PERSON_CREATED',
          entityType: 'Person',
          entityId: 'p1',
          actorId: 'u1',
          createdAt: new Date('2026-09-29T10:00:00Z'),
          metadata: { fullName: 'A' },
        },
        {
          id: 'a2',
          action: 'EVENT_UPDATED',
          entityType: 'Event',
          entityId: 'e1',
          actorId: null,
          createdAt: new Date('2026-09-29T09:00:00Z'),
          metadata: null,
        },
      ]),
    },
    user: { findMany: vi.fn(async () => [{ id: 'u1', displayName: 'Quản trị' }]) },
  };
}
describe('AuditLogService.list', () => {
  it('map actor + metadata sang contract, actorId lạ → actor null', async () => {
    const prisma = makePrisma();
    const result = await new AuditLogService(prisma as never).list('f1', { take: 50 });
    expect(result.items[0]).toMatchObject({
      action: 'PERSON_CREATED',
      actor: { displayName: 'Quản trị' },
      createdAt: '2026-09-29T10:00:00.000Z',
      metadata: { fullName: 'A' },
    });
    expect(result.items[1].actor).toBeNull();
    expect(result.nextCursor).toBeNull();
  });
  it('đủ take+1 dòng → có nextCursor; có entityType thì lọc', async () => {
    const prisma = makePrisma();
    prisma.auditLog.findMany.mockResolvedValue(
      Array.from({ length: 51 }, (_, i) => ({
        id: `a${i}`,
        action: 'X',
        entityType: 'Person',
        entityId: 'p',
        actorId: null,
        createdAt: new Date(),
        metadata: null,
      })),
    );
    const result = await new AuditLogService(prisma as never).list('f1', {
      take: 50,
      entityType: 'Person',
    });
    expect(result.items).toHaveLength(50);
    expect(result.nextCursor).toBe('a49');
    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { familyId: 'f1', entityType: 'Person' }, take: 51 }),
    );
  });
});
