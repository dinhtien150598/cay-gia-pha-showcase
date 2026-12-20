import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { GenealogyService } from './families.service';

// Prisma giả ghi lại lời gọi để khẳng định hành vi, không cần DB.
function makePrisma() {
  const calls: Record<string, unknown[]> = {};
  const record = (key: string) => (arg: unknown) => {
    (calls[key] ??= []).push(arg);
    return arg;
  };
  return {
    calls,
    membership: {
      findUnique: async ({
        where,
      }: {
        where: { familyId_userId: { familyId: string; userId: string } };
      }) =>
        where.familyId_userId.userId === 'admin'
          ? { role: 'ADMIN' }
          : where.familyId_userId.userId === 'member'
            ? { role: 'MEMBER' }
            : null,
    },
    person: {
      findUnique: async () => ({ id: 'p1', familyId: 'f1', fullName: 'Cũ', isLiving: true }),
      update: vi.fn(async ({ data }) => ({ id: 'p1', ...data })),
    },
    changeRequest: {
      findMany: vi.fn(async (arg) => {
        record('changeRequest.findMany')(arg);
        return [];
      }),
    },
    auditLog: { create: vi.fn(async ({ data }) => data) },
  };
}
const actor = { sub: 'admin' };
const configStub = { get: () => 'http://localhost:3000' };
const mailerStub = { send: async () => undefined };

describe('GenealogyService.updatePerson', () => {
  it('ADMIN sửa được và ghi audit PERSON_UPDATED', async () => {
    const prisma = makePrisma();
    const service = new GenealogyService(prisma as never, configStub as never, mailerStub as never);
    await service.updatePerson(actor, 'p1', { fullName: 'Mới', birthDate: '1960-05-20' });
    expect(prisma.person.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'p1' },
        data: expect.objectContaining({ fullName: 'Mới', birthDate: new Date('1960-05-20') }),
      }),
    );
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'PERSON_UPDATED', entityId: 'p1' }),
      }),
    );
  });
  it('MEMBER bị chặn', async () => {
    const prisma = makePrisma();
    const service = new GenealogyService(prisma as never, configStub as never, mailerStub as never);
    await expect(service.updatePerson({ sub: 'member' }, 'p1', { fullName: 'X' })).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.person.update).not.toHaveBeenCalled();
  });
});
describe('GenealogyService.listChangeRequests', () => {
  it('MEMBER chỉ thấy đề xuất của mình', async () => {
    const prisma = makePrisma();
    const service = new GenealogyService(prisma as never, configStub as never, mailerStub as never);
    await service.listChangeRequests('member', 'f1');
    expect(prisma.changeRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { familyId: 'f1', requestedById: 'member' } }),
    );
  });
  it('ADMIN thấy tất cả', async () => {
    const prisma = makePrisma();
    const service = new GenealogyService(prisma as never, configStub as never, mailerStub as never);
    await service.listChangeRequests('admin', 'f1');
    expect(prisma.changeRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { familyId: 'f1' } }),
    );
  });
});
