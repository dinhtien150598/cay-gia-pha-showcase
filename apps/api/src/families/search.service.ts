import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { normalizeName } from '../libs/dedupe';
import { Role } from '@prisma/client';
import type { Person } from '@cay-gia-pha/shared';

// Tìm kiếm người nâng cao: tên + quê (bỏ dấu), lọc sống/mất, có ảnh/tiểu sử, khoảng năm sinh.
// Dataset <1500 (SUBTREE_NODE_LIMIT) — filter in-memory là đủ, không cần full-text index.
// MEMBER xem được dữ liệu đã sanitize (quy tắc riêng tư số 5).
@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}
  async search(
    familyId: string,
    role: Role,
    filters: {
      q?: string;
      living?: boolean;
      hasAvatar?: boolean;
      hasBiography?: boolean;
      birthFrom?: string;
      birthTo?: string;
    },
  ): Promise<Person[]> {
    const persons = await this.prisma.person.findMany({
      where: { familyId },
      orderBy: [{ birthDate: 'asc' }, { fullName: 'asc' }],
    });
    const q = filters.q ? normalizeName(filters.q) : null;
    const birthFrom = filters.birthFrom ? Number(filters.birthFrom) : null;
    const birthTo = filters.birthTo ? Number(filters.birthTo) : null;
    const filtered = persons.filter((p) => {
      const nameNorm = normalizeName(p.fullName);
      const hometownNorm = p.hometown ? normalizeName(p.hometown) : '';
      if (q && !nameNorm.includes(q) && !hometownNorm.includes(q)) return false;
      if (filters.living !== undefined && p.isLiving !== filters.living) return false;
      if (filters.hasAvatar !== undefined && Boolean(p.avatarUrl) !== filters.hasAvatar)
        return false;
      if (filters.hasBiography !== undefined && Boolean(p.biography) !== filters.hasBiography)
        return false;
      if (birthFrom !== null || birthTo !== null) {
        if (!p.birthDate) return false;
        const year = p.birthDate.getFullYear();
        if (birthFrom !== null && year < birthFrom) return false;
        if (birthTo !== null && year > birthTo) return false;
      }
      return true;
    });
    return filtered.map((p) => {
      const isMember = role === Role.MEMBER;
      const hide = isMember && p.isLiving;
      return {
        id: p.id,
        familyId: p.familyId,
        fullName: p.fullName,
        gender: p.gender,
        birthDate: hide ? null : (p.birthDate?.toISOString() ?? null),
        deathDate: p.deathDate?.toISOString() ?? null,
        hometown: hide ? null : p.hometown,
        biography: hide ? null : p.biography,
        avatarUrl: p.avatarUrl,
        isLiving: p.isLiving,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      };
    });
  }
}
