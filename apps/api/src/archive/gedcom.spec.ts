import { describe, expect, it } from 'vitest';
import { buildGedcom } from './gedcom';
import type { Person, Relationship } from '@cay-gia-pha/shared';

const person = (id: string, fullName: string, overrides: Partial<Person> = {}): Person => ({
  id,
  familyId: 'f1',
  fullName,
  gender: null,
  birthDate: null,
  deathDate: null,
  hometown: null,
  biography: null,
  avatarUrl: null,
  isLiving: true,
  createdAt: '',
  updatedAt: '',
  ...overrides,
});
describe('buildGedcom', () => {
  const persons = [
    person('p1', 'Nguyễn Văn Tổ', {
      gender: 'MALE',
      birthDate: '1930-02-10T00:00:00Z',
      deathDate: '2006-09-15T00:00:00Z',
      isLiving: false,
    }),
    person('p2', 'Nguyễn Thị Thủy', { gender: 'FEMALE' }),
    person('p3', 'Nguyễn Văn Minh', { gender: 'MALE', birthDate: '1960-05-20T00:00:00Z' }),
  ];
  const relationships: Relationship[] = [
    {
      id: 'r1',
      familyId: 'f1',
      fromPersonId: 'p1',
      toPersonId: 'p2',
      type: 'SPOUSE',
      createdAt: '',
    },
    {
      id: 'r2',
      familyId: 'f1',
      fromPersonId: 'p1',
      toPersonId: 'p3',
      type: 'PARENT_CHILD',
      createdAt: '',
    },
  ];
  const ged = buildGedcom('Họ Nguyễn', persons, relationships);
  it('có HEAD/TRLR + CHAR UTF-8', () => {
    expect(ged).toContain('0 HEAD');
    expect(ged).toContain('1 CHAR UTF-8');
    expect(ged.trim().endsWith('0 TRLR')).toBe(true);
  });
  it('INDI: NAME dạng Given /Surname/, ngày BIRT/DEAT chuẩn GEDCOM', () => {
    expect(ged).toContain('1 NAME Nguyễn Văn /Tổ/');
    expect(ged).toContain('1 SEX M');
    expect(ged).toContain('2 DATE 10 FEB 1930');
    expect(ged).toContain('2 DATE 15 SEP 2006');
  });
  it('FAM: vợ/chồng chung 1 hộ, con vào CHIL của hộ; HUSB/WIFE theo giới tính', () => {
    expect(ged).toMatch(/0 @F1@ FAM/);
    expect(ged).toContain('1 HUSB @I1@');
    expect(ged).toContain('1 WIFE @I2@');
    expect(ged).toContain('1 CHIL @I3@');
    expect(ged).toContain('1 FAMS @F1@');
  });
  it('giữ nguyên dấu tiếng Việt (UTF-8)', () => {
    expect(ged).toContain('Nguyễn Thị /Thủy/');
  });
});
