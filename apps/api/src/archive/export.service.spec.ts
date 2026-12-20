import { describe, expect, it, vi } from 'vitest';
import { ExportService } from './export.service';

function makePrisma() {
  return {
    family: {
      findUnique: vi.fn(async () => ({
        id: 'f1',
        name: 'Họ Nguyễn (demo)',
        slug: 'ho-nguyen-demo',
      })),
    },
    person: {
      findMany: vi.fn(async () => [
        {
          id: 'p1',
          familyId: 'f1',
          fullName: 'A',
          gender: null,
          birthDate: new Date('1930-02-10'),
          deathDate: null,
          hometown: null,
          biography: null,
          avatarUrl: null,
          isLiving: true,
          createdAt: new Date('2026-01-01'),
          updatedAt: new Date('2026-01-02'),
        },
      ]),
    },
    relationship: {
      findMany: vi.fn(async () => [
        {
          id: 'r1',
          familyId: 'f1',
          fromPersonId: 'p1',
          toPersonId: 'p2',
          type: 'SPOUSE',
          createdAt: new Date('2026-01-01'),
        },
      ]),
    },
    event: {
      findMany: vi.fn(async () => [
        {
          id: 'e1',
          familyId: 'f1',
          title: 'Giỗ',
          type: 'DEATH_ANNIVERSARY',
          startsAt: new Date('2026-10-18'),
          endsAt: null,
          location: null,
          description: null,
          isAnnual: true,
          calendarRule: {
            id: 'c1',
            eventId: 'e1',
            kind: 'LUNAR',
            month: 9,
            day: 9,
            timezone: 'Asia/Ho_Chi_Minh',
          },
        },
      ]),
    },
  };
}
describe('ExportService.exportFamily', () => {
  it('đúng contract FamilyExport: counts + filename + serialize ISO', async () => {
    const prisma = makePrisma();
    const { filename, body } = await new ExportService(prisma as never).exportFamily('f1');
    expect(filename).toMatch(/^gia-pha-ho-nguyen-demo-\d{4}-\d{2}-\d{2}\.json$/);
    expect(body.counts).toEqual({ persons: 1, relationships: 1, events: 1 });
    expect(body.persons[0].birthDate).toBe('1930-02-10T00:00:00.000Z');
    expect(body.relationships[0].createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(body.events[0].calendarRule).toMatchObject({ kind: 'LUNAR', month: 9 });
    expect(typeof body.exportedAt).toBe('string');
  });
});
