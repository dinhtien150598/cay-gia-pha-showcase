import { describe, expect, it, vi } from 'vitest';
import { SourceService } from './source.service';

function makePrisma() {
  return {
    source: {
      findMany: vi.fn(async () => [
        {
          id: 's1',
          familyId: 'f1',
          title: 'Văn khấn cổ',
          description: null,
          sourceType: 'DOCUMENT',
          fileUrl: null,
          personId: null,
          createdById: 'u1',
          createdAt: new Date('2026-09-29T00:00:00Z'),
          createdBy: { displayName: 'Quản trị' },
          person: null,
        },
      ]),
      findFirst: vi.fn(async () => ({
        id: 's1',
        familyId: 'f1',
        title: 'Văn khấn cổ',
        fileUrl: null,
      })),
      create: vi.fn(async ({ data }) => ({
        id: 's-new',
        ...data,
        createdBy: { displayName: 'X' },
        person: null,
      })),
      update: vi.fn(async ({ data }) => ({ id: 's1', ...data })),
      delete: vi.fn(async () => undefined),
    },
    auditLog: { create: vi.fn(async ({ data }) => data) },
  };
}
describe('SourceService', () => {
  it('create ghi audit SOURCE_CREATED', async () => {
    const prisma = makePrisma();
    await new SourceService(prisma as never).create({ sub: 'u1' }, 'f1', {
      title: 'Tư liệu mới',
      sourceType: 'OTHER',
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'SOURCE_CREATED',
          metadata: { title: 'Tư liệu mới' },
        }),
      }),
    );
  });
  it('attachFile lưu file và cập nhật fileUrl', async () => {
    const prisma = makePrisma();
    const updated = await new SourceService(prisma as never).attachFile(
      { sub: 'u1' },
      'f1',
      's1',
      'scan.png',
      Buffer.from('x'),
    );
    expect(updated.fileUrl).toMatch(/^\/uploads\/source-s1-/);
  });
  it('remove xoá + audit SOURCE_DELETED', async () => {
    const prisma = makePrisma();
    await new SourceService(prisma as never).remove({ sub: 'u1' }, 'f1', 's1');
    expect(prisma.source.delete).toHaveBeenCalledWith({ where: { id: 's1' } });
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ action: 'SOURCE_DELETED' }) }),
    );
  });
  it('source không thuộc dòng họ → NotFound', async () => {
    const prisma = makePrisma();
    (prisma.source as { findFirst: () => Promise<unknown> }).findFirst = async () => null;
    await expect(
      new SourceService(prisma as never).remove({ sub: 'u1' }, 'f-khac', 's1'),
    ).rejects.toThrow('Không tìm thấy tư liệu.');
  });
});
