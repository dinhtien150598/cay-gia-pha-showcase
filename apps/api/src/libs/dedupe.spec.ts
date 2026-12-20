import { describe, expect, it } from 'vitest';
import { findDuplicateGroups, findSimilar, levenshtein, normalizeName } from './dedupe';
import type { Person } from '@cay-gia-pha/shared';

const person = (id: string, fullName: string, birthDate?: string): Person => ({
  id,
  familyId: 'f1',
  fullName,
  gender: null,
  birthDate: birthDate ? `${birthDate}T00:00:00Z` : null,
  deathDate: null,
  hometown: null,
  biography: null,
  avatarUrl: null,
  isLiving: true,
  createdAt: '',
  updatedAt: '',
});
describe('normalizeName + levenshtein', () => {
  it('bỏ dấu + hạ chữ + gộp space', () => {
    expect(normalizeName('  Nguyễn   Văn  Hòa ')).toBe('nguyen van hoa');
    expect(normalizeName('Đỗ Đứa')).toBe('do dua');
  });
  it('levenshtein cơ bản (trên tên đã chuẩn hoá)', () => {
    expect(levenshtein(normalizeName('Nguyễn Văn Hòa'), normalizeName('Nguyen Van Hoa'))).toBe(0);
    expect(levenshtein('minh', 'mhn')).toBe(2);
  });
});
describe('findSimilar', () => {
  const rows = [
    person('p1', 'Nguyễn Văn Hòa', '1891-04-27'),
    person('p2', 'Nguyen Van Hoa', '1891-04-27'),
    person('p3', 'Nguyễn Văn Hoà'),
    person('p4', 'Nguyễn Văn Minh', '1960-05-20'),
  ];
  it('tên giống hệt (dù khác dấu/ngày sinh) → nghi trùng', () => {
    const similar = findSimilar(rows, { fullName: 'nguyen van hoa' });
    expect(similar.map((p) => p.id).sort()).toEqual(['p1', 'p2', 'p3']);
  });
  it('cùng năm sinh + tên lệch ≤2 → nghi trùng', () => {
    const similar = findSimilar(rows, { fullName: 'Nguyễn Văn Hoaa', birthDate: '1891-04-27' });
    expect(similar.map((p) => p.id)).toContain('p1');
  });
  it('tên lệch 2 nhưng khác năm sinh → không nghi', () => {
    const similar = findSimilar(rows, { fullName: 'Nguyễn Văn Hoaa', birthDate: '1960-05-20' });
    expect(similar).toHaveLength(0);
  });
});
describe('findDuplicateGroups', () => {
  it('nhóm các cặp trùng, trả nhóm ≥2 người', () => {
    const groups = findDuplicateGroups([
      person('a', 'Nguyễn Văn Hòa', '1891-01-01'),
      person('b', 'Nguyen Van Hoa', '1891-01-01'),
      person('c', 'Nguyễn Văn Minh', '1960-01-01'),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].map((p) => p.id).sort()).toEqual(['a', 'b']);
  });
});
