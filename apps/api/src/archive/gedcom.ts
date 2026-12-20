// Xuất GEDCOM 5.5.1 (chuẩn trao đổi phả hệ quốc tế) từ persons + relationships.
// Hàm THUẦN — cùng pattern với lunar.ts/csv.ts. Chỉ xuất; nhập GEDCOM làm sau nếu cần.

import type { Person, Relationship } from '@cay-gia-pha/shared';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
// GEDCOM 5.5.1 ngày: "10 FEB 1930". Cắt chuỗi ISO, không new Date (bẫy múi giờ).
function gedcomDate(iso: string | null): string | null {
  if (!iso) return null;
  const day = Number(iso.slice(8, 10));
  const month = MONTHS[Number(iso.slice(5, 7)) - 1];
  const year = iso.slice(0, 4);
  return `${day} ${month} ${year}`;
}
// Họ tên Việt: token cuối làm SURN (họ), còn lại GIVN. GEDCOM: "GIVEN /SURNAME/".
function splitName(fullName: string): { given: string; surname: string } {
  const tokens = fullName.trim().split(/\s+/);
  const surname = tokens.pop() ?? '';
  return { given: tokens.join(' '), surname };
}
export function buildGedcom(
  familyName: string,
  persons: Person[],
  relationships: Relationship[],
): string {
  const indiId = new Map(persons.map((p, index) => [p.id, `I${index + 1}`]));
  // FAM: mỗi cặp SPOUSE một hộ; người đơn thân có con thì có FAM riêng.
  const famOfPerson = new Map<string, string>();
  const famSpouses = new Map<string, Set<string>>();
  const famChildren = new Map<string, string[]>();
  let famCounter = 0;
  const ensureFam = (personId: string): string => {
    const existing = famOfPerson.get(personId);
    if (existing) return existing;
    famCounter += 1;
    const famId = `F${famCounter}`;
    famOfPerson.set(personId, famId);
    famSpouses.set(famId, new Set([personId]));
    return famId;
  };
  for (const r of relationships.filter((rel) => rel.type === 'SPOUSE')) {
    const famA = ensureFam(r.fromPersonId);
    const famB = ensureFam(r.toPersonId);
    if (famA !== famB) {
      // gộp FAM của vợ chồng thành một hộ
      const keep = famA;
      const merge = famB;
      for (const member of famSpouses.get(merge) ?? new Set<string>()) {
        famOfPerson.set(member, keep);
        famSpouses.get(keep)!.add(member);
      }
      famChildren.set(keep, [...(famChildren.get(keep) ?? []), ...(famChildren.get(merge) ?? [])]);
      famSpouses.delete(merge);
      famChildren.delete(merge);
    }
  }
  for (const r of relationships.filter((rel) => rel.type === 'PARENT_CHILD')) {
    const famId = ensureFam(r.fromPersonId);
    famChildren.set(famId, [...(famChildren.get(famId) ?? []), r.toPersonId]);
  }
  const lines: string[] = [
    '0 HEAD',
    '1 SOUR CayGiaPha',
    '2 NAME Cây Gia Phả',
    '1 GEDC',
    '2 VERS 5.5.1',
    '2 FORM LINEAGE-LINKED',
    '1 CHAR UTF-8',
    `1 DATE ${gedcomDate(new Date().toISOString()) ?? ''}`,
  ];
  const genderById = new Map(persons.map((p) => [p.id, p.gender]));
  for (const person of persons) {
    const { given, surname } = splitName(person.fullName);
    lines.push(
      `0 @${indiId.get(person.id)}@ INDI`,
      `1 NAME ${given} /${surname}/`,
      `2 GIVN ${given}`,
      `2 SURN ${surname}`,
    );
    if (person.gender === 'MALE') lines.push('1 SEX M');
    else if (person.gender === 'FEMALE') lines.push('1 SEX F');
    const birth = gedcomDate(person.birthDate);
    if (birth) lines.push('1 BIRT', `2 DATE ${birth}`);
    const death = gedcomDate(person.deathDate);
    if (death) lines.push('1 DEAT', `2 DATE ${death}`);
    const famId = famOfPerson.get(person.id);
    if (famId) lines.push(`1 FAMS @${famId}@`);
  }
  for (const [famId, spouseIds] of [...famSpouses.entries()].sort((a, b) =>
    a[0].localeCompare(b[0], undefined, { numeric: true }),
  )) {
    lines.push(`0 @${famId}@ FAM`);
    for (const spouseId of spouseIds) {
      const tag = genderById.get(spouseId) === 'FEMALE' ? 'WIFE' : 'HUSB';
      lines.push(`1 ${tag} @${indiId.get(spouseId)}@`);
    }
    for (const childId of famChildren.get(famId) ?? [])
      lines.push(`1 CHIL @${indiId.get(childId)}@`);
  }
  lines.push('0 TRLR', '');
  return lines.join('\n');
}
