import type { Person, PersonDetail } from '@cay-gia-pha/shared';
// Năm lấy bằng cắt chuỗi ISO, KHÔNG dùng new Date().getFullYear() — trôi năm ở múi giờ âm.
export function yearOf(iso: string | null): string | null {
  return iso ? iso.slice(0, 4) : null;
}
export function personYears(p: Person): string {
  const birth = yearOf(p.birthDate) ?? '?';
  const death = yearOf(p.deathDate);
  if (!p.isLiving && death) return `${birth} – ${death}`;
  if (!p.isLiving) return `${birth} – ?`;
  return `sinh ${birth}`;
}
export function genderLabel(p: Person): string {
  return p.gender === 'MALE' ? 'Nam' : p.gender === 'FEMALE' ? 'Nữ' : '—';
}
// Chuẩn hoá để tìm kiếm bỏ dấu: "Nguyễn Văn Hòa" khớp "nguyen van hoa".
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}
// Nhóm quan hệ của PersonDetail. Chiều đã cố định: PARENT_CHILD from=cha/mẹ → to=con.
export function groupRelations(detail: PersonDetail) {
  const parents = detail.relationshipsTo
    .filter((r) => r.type === 'PARENT_CHILD')
    .map((r) => r.fromPerson);
  const children = detail.relationshipsFrom
    .filter((r) => r.type === 'PARENT_CHILD')
    .map((r) => r.toPerson);
  const spouses = [...detail.relationshipsFrom, ...detail.relationshipsTo]
    .filter((r) => r.type === 'SPOUSE')
    .map((r) => ('toPerson' in r ? r.toPerson : r.fromPerson));
  const dedupe = (rows: Person[]) => [...new Map(rows.map((p) => [p.id, p])).values()];
  return { parents: dedupe(parents), children: dedupe(children), spouses: dedupe(spouses) };
}
