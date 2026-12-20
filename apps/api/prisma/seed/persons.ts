import { PrismaClient, RelationshipType } from '@prisma/client';

// Dòng họ demo 12 thế hệ (thủy tổ 1695 → đời nay) — id tường minh để nối quan hệ dễ đọc.
// Chuỗi tổ tiên dài chủ yếu để test cây sâu + badge 'Đời N' + tìm kiếm người gốc.
type PersonSeed = {
  id: string;
  fullName: string;
  gender?: string;
  birthDate?: string;
  deathDate?: string;
  isLiving?: boolean;
  hometown?: string;
  biography?: string;
};
const PEOPLE: PersonSeed[] = [
  // Tổ tiên xa — chuỗi 8 đời TRÊN cụ Tổ (1695 → 1891, cách nhau ~28 năm) để test cây sâu:
  // chọn thủy tổ làm gốc sẽ thấy 12 đời, hơn yêu cầu "đến đời thứ 9" một khoảng để chắc.
  {
    id: 'p-tro-khoi',
    fullName: 'Nguyễn Văn Khởi',
    gender: 'MALE',
    birthDate: '1695-03-03',
    deathDate: '1762-11-19',
    isLiving: false,
    hometown: 'Gia Lâm, Hà Nội',
    biography: 'Thủy tổ dòng họ theo chân quân Nam tiến về lập làng.',
  },
  {
    id: 'p-tro-2k',
    fullName: 'Nguyễn Văn Nghi',
    gender: 'MALE',
    birthDate: '1723-06-15',
    deathDate: '1789-02-02',
    isLiving: false,
    hometown: 'Gia Lâm, Hà Nội',
  },
  {
    id: 'p-tro-3k',
    fullName: 'Nguyễn Văn Tuấn',
    gender: 'MALE',
    birthDate: '1751-09-09',
    deathDate: '1815-04-21',
    isLiving: false,
    hometown: 'Gia Lâm, Hà Nội',
  },
  {
    id: 'p-tro-4k',
    fullName: 'Nguyễn Văn Cẩn',
    gender: 'MALE',
    birthDate: '1779-01-25',
    deathDate: '1841-07-07',
    isLiving: false,
    hometown: 'Gia Lâm, Hà Nội',
  },
  {
    id: 'p-tro-5k',
    fullName: 'Nguyễn Văn Dự',
    gender: 'MALE',
    birthDate: '1807-08-14',
    deathDate: '1870-05-30',
    isLiving: false,
    hometown: 'Gia Lâm, Hà Nội',
  },
  {
    id: 'p-tro-6k',
    fullName: 'Nguyễn Văn Luyện',
    gender: 'MALE',
    birthDate: '1835-02-18',
    deathDate: '1898-10-12',
    isLiving: false,
    hometown: 'Gia Lâm, Hà Nội',
  },
  {
    id: 'p-tro-7k',
    fullName: 'Nguyễn Văn Thận',
    gender: 'MALE',
    birthDate: '1863-12-01',
    deathDate: '1926-06-16',
    isLiving: false,
    hometown: 'Gia Lâm, Hà Nội',
  },
  {
    id: 'p-tro-8k',
    fullName: 'Nguyễn Văn Hòa',
    gender: 'MALE',
    birthDate: '1891-04-27',
    deathDate: '1954-09-08',
    isLiving: false,
    hometown: 'Gia Lâm, Hà Nội',
  },
  {
    id: 'p-tro-ba',
    fullName: 'Trần Thị Ba',
    gender: 'FEMALE',
    birthDate: '1698-05-05',
    deathDate: '1766-01-11',
    isLiving: false,
    hometown: 'Văn Giang, Hưng Yên',
  },
  // Đời 9 — cụ tổ (đã mất, có giỗ)
  {
    id: 'p-tro-1',
    fullName: 'Nguyễn Văn Tổ',
    gender: 'MALE',
    birthDate: '1930-02-10',
    deathDate: '2006-09-15',
    isLiving: false,
    hometown: 'Hà Nội',
    biography: 'Thầy giáo làng, mở lớp học chữ đầu tiên của xã.',
  },
  {
    id: 'p-tro-2',
    fullName: 'Nguyễn Thị Thủy',
    gender: 'FEMALE',
    birthDate: '1935-07-21',
    deathDate: '2018-03-02',
    isLiving: false,
    hometown: 'Hưng Yên',
    biography: 'Nguồn cội của nghề làm bánh gia đình.',
  },
  // Đời 10
  {
    id: 'p-minh',
    fullName: 'Nguyễn Văn Minh',
    gender: 'MALE',
    birthDate: '1960-05-20',
    isLiving: true,
    hometown: 'Hà Nội',
    biography: 'Con trưởng cụ Tổ, kỹ sư cầu đường.',
  },
  {
    id: 'p-ha',
    fullName: 'Lê Thu Hà',
    gender: 'FEMALE',
    birthDate: '1963-11-08',
    isLiving: true,
    hometown: 'Hải Dương',
  },
  {
    id: 'p-lan',
    fullName: 'Nguyễn Thị Lan',
    gender: 'FEMALE',
    birthDate: '1965-04-12',
    isLiving: true,
    hometown: 'Hà Nội',
  },
  {
    id: 'p-toan',
    fullName: 'Trần Quốc Toản',
    gender: 'MALE',
    birthDate: '1962-01-30',
    isLiving: true,
    hometown: 'Nam Định',
  },
  // Đời 3
  {
    id: 'p-an',
    fullName: 'Nguyễn Hoàng An',
    gender: 'MALE',
    birthDate: '1989-03-14',
    isLiving: true,
    hometown: 'Hà Nội',
    biography: 'Lập trình viên, người giữ cây gia phả này.',
  },
  {
    id: 'p-linh',
    fullName: 'Phạm Khánh Linh',
    gender: 'FEMALE',
    birthDate: '1991-08-25',
    isLiving: true,
    hometown: 'Thái Bình',
  },
  {
    id: 'p-thao',
    fullName: 'Nguyễn Thu Thảo',
    gender: 'FEMALE',
    birthDate: '1994-12-02',
    isLiving: true,
    hometown: 'Đà Nẵng',
  },
  {
    id: 'p-duc',
    fullName: 'Trần Minh Đức',
    gender: 'MALE',
    birthDate: '1992-06-18',
    isLiving: true,
    hometown: 'Nam Định',
  },
  // Đời 4
  {
    id: 'p-nam',
    fullName: 'Nguyễn Bảo Nam',
    gender: 'MALE',
    birthDate: '2021-04-20',
    isLiving: true,
    hometown: 'Hà Nội',
  },
];
// PARENT_CHILD: from = cha/mẹ → to = con. SPOUSE: cặp vợ chồng.
const LINKS: { from: string; to: string; type: RelationshipType }[] = [
  { from: 'p-tro-1', to: 'p-minh', type: RelationshipType.PARENT_CHILD },
  { from: 'p-tro-1', to: 'p-lan', type: RelationshipType.PARENT_CHILD },
  { from: 'p-tro-2', to: 'p-minh', type: RelationshipType.PARENT_CHILD },
  { from: 'p-tro-2', to: 'p-lan', type: RelationshipType.PARENT_CHILD },
  { from: 'p-minh', to: 'p-an', type: RelationshipType.PARENT_CHILD },
  { from: 'p-minh', to: 'p-thao', type: RelationshipType.PARENT_CHILD },
  { from: 'p-ha', to: 'p-an', type: RelationshipType.PARENT_CHILD },
  { from: 'p-ha', to: 'p-thao', type: RelationshipType.PARENT_CHILD },
  { from: 'p-lan', to: 'p-duc', type: RelationshipType.PARENT_CHILD },
  { from: 'p-toan', to: 'p-duc', type: RelationshipType.PARENT_CHILD },
  { from: 'p-an', to: 'p-nam', type: RelationshipType.PARENT_CHILD },
  { from: 'p-linh', to: 'p-nam', type: RelationshipType.PARENT_CHILD },
  // Chuỗi tổ tiên: đời trên → đời dưới, đời cuối (Hòa) là cha của cụ Tổ.
  { from: 'p-tro-khoi', to: 'p-tro-2k', type: RelationshipType.PARENT_CHILD },
  { from: 'p-tro-2k', to: 'p-tro-3k', type: RelationshipType.PARENT_CHILD },
  { from: 'p-tro-3k', to: 'p-tro-4k', type: RelationshipType.PARENT_CHILD },
  { from: 'p-tro-4k', to: 'p-tro-5k', type: RelationshipType.PARENT_CHILD },
  { from: 'p-tro-5k', to: 'p-tro-6k', type: RelationshipType.PARENT_CHILD },
  { from: 'p-tro-6k', to: 'p-tro-7k', type: RelationshipType.PARENT_CHILD },
  { from: 'p-tro-7k', to: 'p-tro-8k', type: RelationshipType.PARENT_CHILD },
  { from: 'p-tro-8k', to: 'p-tro-1', type: RelationshipType.PARENT_CHILD },
  { from: 'p-tro-khoi', to: 'p-tro-ba', type: RelationshipType.SPOUSE },
  { from: 'p-tro-1', to: 'p-tro-2', type: RelationshipType.SPOUSE },
  { from: 'p-minh', to: 'p-ha', type: RelationshipType.SPOUSE },
  { from: 'p-lan', to: 'p-toan', type: RelationshipType.SPOUSE },
  { from: 'p-an', to: 'p-linh', type: RelationshipType.SPOUSE },
];

export async function seedPersons(prisma: PrismaClient, familyId: string) {
  await prisma.person.createMany({
    data: PEOPLE.map((p) => ({
      id: p.id,
      familyId,
      fullName: p.fullName,
      gender: p.gender ?? null,
      birthDate: p.birthDate ? new Date(p.birthDate) : null,
      deathDate: p.deathDate ? new Date(p.deathDate) : null,
      isLiving: p.isLiving ?? true,
      hometown: p.hometown ?? null,
      biography: p.biography ?? null,
    })),
  });
  await prisma.relationship.createMany({
    data: LINKS.map((link) => ({
      familyId,
      fromPersonId: link.from,
      toPersonId: link.to,
      type: link.type,
    })),
  });
  return { people: PEOPLE.length, links: LINKS.length };
}
