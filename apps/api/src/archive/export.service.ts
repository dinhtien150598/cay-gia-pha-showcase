import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { FamilyExport } from '@cay-gia-pha/shared';
import { buildGedcom } from './gedcom';
import { buildIcs } from './ics';
import { expandOccurrences } from '../libs/occurrence';

// Backup dữ liệu dòng họ ra JSON — chỉ ADMIN. CSV import sẽ làm ở nhịp sau.
@Injectable()
export class ExportService {
  constructor(private readonly prisma: PrismaService) {}
  async exportFamily(familyId: string): Promise<{ filename: string; body: FamilyExport }> {
    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family) throw new NotFoundException('Không tìm thấy dòng họ.');
    const [persons, relationships, events] = await Promise.all([
      this.prisma.person.findMany({ where: { familyId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.relationship.findMany({ where: { familyId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.event.findMany({
        where: { familyId },
        orderBy: { startsAt: 'asc' },
        include: { calendarRule: true },
      }),
    ]);
    const serializeDate = (value: Date | null) => value?.toISOString() ?? null;
    const body: FamilyExport = {
      exportedAt: new Date().toISOString(),
      family: { name: family.name, slug: family.slug },
      counts: {
        persons: persons.length,
        relationships: relationships.length,
        events: events.length,
      },
      persons: persons.map((p) => ({
        ...p,
        birthDate: serializeDate(p.birthDate),
        deathDate: serializeDate(p.deathDate),
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
      relationships: relationships.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
      events: events.map((e) => ({
        ...e,
        startsAt: e.startsAt.toISOString(),
        endsAt: serializeDate(e.endsAt),
        calendarRule: e.calendarRule,
      })),
    };
    return {
      filename: `gia-pha-${family.slug}-${new Date().toISOString().slice(0, 10)}.json`,
      body,
    };
  }
  // GEDCOM 5.5.1 — mở bằng phần mềm phả hệ chuẩn (Gramps, Family Tree Maker…).
  async exportGedcom(familyId: string): Promise<{ filename: string; body: string }> {
    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family) throw new NotFoundException('Không tìm thấy dòng họ.');
    const [persons, relationships] = await Promise.all([
      this.prisma.person.findMany({ where: { familyId }, orderBy: { createdAt: 'asc' } }),
      this.prisma.relationship.findMany({ where: { familyId }, orderBy: { createdAt: 'asc' } }),
    ]);
    const serialize = <T extends { birthDate: Date | null; deathDate: Date | null }>(p: T) => ({
      ...p,
      birthDate: p.birthDate?.toISOString() ?? null,
      deathDate: p.deathDate?.toISOString() ?? null,
    });
    return {
      filename: `gia-pha-${family.slug}.ged`,
      body: buildGedcom(
        family.name,
        persons.map((p) => ({
          ...serialize(p),
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
        })),
        relationships.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
      ),
    };
  }
  // Lịch ICS — occurrences 12 tháng tới (giỗ ÂL đã quy đổi dương).
  async exportIcs(familyId: string): Promise<{ filename: string; body: string }> {
    const family = await this.prisma.family.findUnique({ where: { id: familyId } });
    if (!family) throw new NotFoundException('Không tìm thấy dòng họ.');
    const [events, persons] = await Promise.all([
      this.prisma.event.findMany({ where: { familyId }, include: { calendarRule: true } }),
      this.prisma.person.findMany({
        where: { familyId },
        select: { id: true, fullName: true, birthDate: true, deathDate: true, isLiving: true },
      }),
    ]);
    const occurrences = expandOccurrences({ events, persons, fromDate: new Date(), days: 365 });
    return {
      filename: `lich-${family.slug}.ics`,
      body: buildIcs(
        `${family.name} — lịch dòng họ`,
        occurrences.map((o) => ({ ...o, date: o.date.toISOString() })),
      ),
    };
  }
}
