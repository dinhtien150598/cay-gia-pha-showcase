// Phát hiện người trùng: chuẩn hoá tên bỏ dấu + so năm sinh, khoảng cách Levenshtein.
// Hàm THUẦN — dùng bởi endpoint gợi ý khi thêm người và nhóm trùng toàn dòng họ.

import type { Person } from '@cay-gia-pha/shared';

export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export function levenshtein(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [
    i,
    ...Array<number>(b.length).fill(0),
  ]);
  for (let j = 0; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
  return rows[a.length][b.length];
}
function sameBirthYear(a: Person, b: Person): boolean {
  return Boolean(a.birthDate && b.birthDate && a.birthDate.slice(0, 4) === b.birthDate.slice(0, 4));
}
// Hai người coi là "nghi trùng" khi: tên chuẩn hoá giống hệt, HOẶC (cùng năm sinh VÀ tên lệch ≤2 ký tự).
export function isSimilar(a: Person, b: Person): boolean {
  if (a.id === b.id) return false;
  const nameA = normalizeName(a.fullName);
  const nameB = normalizeName(b.fullName);
  if (nameA === nameB) return true;
  return sameBirthYear(a, b) && levenshtein(nameA, nameB) <= 2;
}
/** Gợi ý khi đang nhập: những người trong danh sách nghi trùng với bản nháp (chưa có id). */
export function findSimilar(
  persons: Person[],
  draft: { fullName: string; birthDate?: string | null },
): Person[] {
  const draftPerson = {
    id: 'draft',
    fullName: draft.fullName,
    birthDate: draft.birthDate ?? null,
  } as Person;
  return persons.filter((p) => isSimilar(draftPerson, p));
}
/** Nhóm trùng toàn dòng họ: union-find các cặp nghi trùng, trả các nhóm ≥2 người. */
export function findDuplicateGroups(persons: Person[]): Person[][] {
  const parent = new Map(persons.map((p) => [p.id, p.id]));
  const find = (id: string): string => {
    const root = parent.get(id) ?? id;
    if (root !== id) {
      const top = find(root);
      parent.set(id, top);
      return top;
    }
    return root;
  };
  for (let i = 0; i < persons.length; i++)
    for (let j = i + 1; j < persons.length; j++)
      if (isSimilar(persons[i], persons[j])) parent.set(find(persons[i].id), find(persons[j].id));
  const groups = new Map<string, Person[]>();
  for (const person of persons) {
    const root = find(person.id);
    groups.set(root, [...(groups.get(root) ?? []), person]);
  }
  return [...groups.values()].filter((group) => group.length >= 2);
}
