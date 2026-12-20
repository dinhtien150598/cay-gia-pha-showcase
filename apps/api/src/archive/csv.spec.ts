import { describe, expect, it } from 'vitest';
import { detectDelimiter, parseCsv, parsePersonRows } from './csv';

describe('parseCsv', () => {
  it('cơ bản + bỏ BOM của Excel', () => {
    expect(parseCsv('﻿a,b\r\n1,2\n3,4')).toEqual([
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ]);
  });
  it('ngoặc kép chứa dấu phẩy + "" escape', () => {
    const content = 'name,note\n"Trần, A","Nói ""chào"""';
    expect(parseCsv(content)).toEqual([
      ['name', 'note'],
      ['Trần, A', 'Nói "chào"'],
    ]);
  });
  it('sniff dấu ; khi nhiều hơn dấu ,', () => {
    expect(detectDelimiter('a;b;c')).toBe(';');
    expect(detectDelimiter('a,b,c')).toBe(',');
    expect(parseCsv('a;b\n1;2', ';')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });
});
describe('parsePersonRows', () => {
  const csv = [
    'fullName,gender,birthDate,deathDate,isLiving,hometown',
    'Nguyễn Văn A,MALE,1980-01-01,,1,Hà Nội',
    'Nguyễn Thị B,FEMALE,1975-05-05,2020-08-08,false,Hưng Yên',
    ',,,', // dòng trống tên → bỏ
  ].join('\n');
  it('đọc đúng các cột, dòng trống tên bị bỏ', () => {
    const parsed = parsePersonRows(csv);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0].line).toBe(2);
    expect(parsed.rows[0].row.fullName).toBe('Nguyễn Văn A');
    expect(parsed.rows[0].row.isLiving).toBe(true);
    expect(parsed.rows[0].row.birthDate).toBe('1980-01-01');
    expect(parsed.rows[1].row.fullName).toBe('Nguyễn Thị B');
    expect(parsed.rows[1].row.isLiving).toBe(false);
    expect(parsed.rows[1].row.deathDate).toBe('2020-08-08');
  });
  it('ngày sai định dạng → ném lỗi kèm số dòng', () => {
    expect(() => parsePersonRows('fullName,birthDate\nA,01/01/1980')).toThrow('Dòng 2');
  });
  it('thiếu header fullName → ném lỗi', () => {
    expect(() => parsePersonRows('name\nA')).toThrow('fullName');
  });
});
