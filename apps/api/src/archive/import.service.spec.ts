import { describe, expect, it, vi } from 'vitest';
import { ImportService } from './import.service';

const CSV = [
  'fullName,gender,birthDate,isLiving,hometown',
  'Nguyễn Mới Một,MALE,1980-01-01,1,Hà Nội',
  'Nguyễn Mới Hai,FEMALE,1975-05-05,0,Hưng Yên',
  'Nguyễn Trùng,MALE,1990-01-01,1,', // trùng (stub trả existing)
  'Ngày Xấu,MALE,30/12/1990,1,', // birthDate sai format đã bị parse chặn, dòng này chỉ để đủ 4
].join('\n');

function makePrisma({ duplicate }: { duplicate: boolean }) {
  return {
    person: {
      findFirst: vi.fn(async () => (duplicate ? { id: 'p-old' } : null)),
      create: vi.fn(async ({ data }) => ({ id: `p-${data.fullName}`, ...data })),
    },
    auditLog: { create: vi.fn(async ({ data }) => data) },
  };
}
describe('ImportService.importPersons', () => {
  it('tạo người hợp lệ + ghi audit PERSONS_IMPORTED', async () => {
    const prisma = makePrisma({ duplicate: false });
    // bỏ dòng ngày sai bằng CSV riêng cho case này
    const csv = CSV.split('\n')
      .filter((l) => !l.startsWith('Ngày Xấu') && !l.startsWith('Nguyễn Trùng'))
      .join('\n');
    const report = await new ImportService(prisma as never).importPersons({ sub: 'u1' }, 'f1', csv);
    expect(report).toMatchObject({ totalRows: 2, created: 2, skipped: [] });
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ action: 'PERSONS_IMPORTED' }) }),
    );
  });
  it('trùng người → bỏ qua kèm lý do, không tạo', async () => {
    const prisma = makePrisma({ duplicate: true });
    const csv = 'fullName,birthDate\nNguyễn Trùng,1990-01-01';
    const report = await new ImportService(prisma as never).importPersons({ sub: 'u1' }, 'f1', csv);
    expect(report.created).toBe(0);
    expect(report.skipped).toEqual([
      { line: 2, reason: 'Đã có "Nguyễn Trùng" sinh 1990-01-01 trong dòng họ.' },
    ]);
    expect(prisma.person.create).not.toHaveBeenCalled();
  });
  it('CSV sai cấu trúc → ném lỗi để controller trả 400', async () => {
    const prisma = makePrisma({ duplicate: false });
    await expect(
      new ImportService(prisma as never).importPersons({ sub: 'u1' }, 'f1', 'name\nA'),
    ).rejects.toThrow('fullName');
  });
});
