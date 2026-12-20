import { describe, expect, it } from 'vitest';
import { convertLunar2Solar, convertSolar2Lunar } from './lunar';

// Fixture lịch sử biết chắc (âm lịch Việt Nam).
describe('lunar', () => {
  it('Tết Bính Ngọ: ÂL 1/1/2026 = 17/02/2026', () => {
    expect(convertLunar2Solar(1, 1, 2026)).toEqual({ dd: 17, mm: 2, yyyy: 2026 });
    expect(convertSolar2Lunar(17, 2, 2026)).toMatchObject({
      day: 1,
      month: 1,
      year: 2026,
      leap: false,
    });
  });
  it('Giỗ Tổ Hùng Vương: ÂL 10/3/2026 = 26/04/2026 (đối chiếu Báo Phú Thọ)', () => {
    expect(convertLunar2Solar(10, 3, 2026)).toEqual({ dd: 26, mm: 4, yyyy: 2026 });
    expect(convertSolar2Lunar(26, 4, 2026)).toMatchObject({ day: 10, month: 3, year: 2026 });
  });
  it('Trung thu: ÂL 15/8/2026 = 25/09/2026', () => {
    expect(convertLunar2Solar(15, 8, 2026)).toEqual({ dd: 25, mm: 9, yyyy: 2026 });
  });
  it('Tết Quý Mão: ÂL 1/1/2023 = 22/01/2023', () => {
    expect(convertLunar2Solar(1, 1, 2023)).toEqual({ dd: 22, mm: 1, yyyy: 2023 });
  });
  it('ÂL 9/9/2026 (giỗ một năm của seed demo)', () => {
    const solar = convertLunar2Solar(9, 9, 2026);
    expect(solar).not.toBeNull();
    expect(convertSolar2Lunar(solar!.dd, solar!.mm, solar!.yyyy)).toMatchObject({
      day: 9,
      month: 9,
      year: 2026,
    });
  });
  it('Rơi vào năm nhuận âm: ÂL 1/1/2025 = 29/01/2025 (2025 nhuận tháng 6)', () => {
    expect(convertLunar2Solar(1, 1, 2025)).toEqual({ dd: 29, mm: 1, yyyy: 2025 });
    expect(convertSolar2Lunar(29, 1, 2025)).toMatchObject({ day: 1, month: 1, year: 2025 });
  });
});
