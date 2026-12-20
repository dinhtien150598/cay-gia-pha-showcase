import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { parsePersonRows } from './csv';
import type { ImportReport, ImportSkippedRow } from '@cay-gia-pha/shared';

// Nhập người từ CSV (đối của export). Validate từng dòng: ngày hợp lệ + chống trùng (fullName + birthDate).
@Injectable()
export class ImportService {
  constructor(private readonly prisma: PrismaService) {}
  async importPersons(
    actor: { sub: string },
    familyId: string,
    content: string,
  ): Promise<ImportReport> {
    const parsed = parsePersonRows(content); // lỗi cấu trúc (header/ngày sai) ném ra controller → 400
    const skipped: ImportSkippedRow[] = [];
    let created = 0;
    for (const { line, row } of parsed.rows) {
      const birthDate = row.birthDate ? new Date(row.birthDate) : null;
      const deathDate = row.deathDate ? new Date(row.deathDate) : null;
      if (row.birthDate && Number.isNaN(birthDate!.getTime())) {
        skipped.push({ line, reason: `birthDate không hợp lệ: ${row.birthDate}` });
        continue;
      }
      if (row.deathDate && Number.isNaN(deathDate!.getTime())) {
        skipped.push({ line, reason: `deathDate không hợp lệ: ${row.deathDate}` });
        continue;
      }
      const duplicate = await this.prisma.person.findFirst({
        where: { familyId, fullName: row.fullName, birthDate: birthDate },
        select: { id: true },
      });
      if (duplicate) {
        skipped.push({
          line,
          reason: `Đã có "${row.fullName}"${row.birthDate ? ` sinh ${row.birthDate}` : ''} trong dòng họ.`,
        });
        continue;
      }
      await this.prisma.person.create({
        data: {
          familyId,
          fullName: row.fullName,
          gender: row.gender,
          birthDate: birthDate ?? undefined,
          deathDate: deathDate ?? undefined,
          hometown: row.hometown,
          biography: row.biography,
          isLiving: row.isLiving,
        },
      });
      created++;
    }
    await this.prisma.auditLog.create({
      data: {
        familyId,
        actorId: actor.sub,
        action: 'PERSONS_IMPORTED',
        entityType: 'Person',
        entityId: familyId,
        metadata: { totalRows: parsed.rows.length, created, skipped: skipped.length },
      },
    });
    return { totalRows: parsed.rows.length, created, skipped };
  }
}
