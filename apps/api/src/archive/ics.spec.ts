import { describe, expect, it } from 'vitest';
import { buildIcs } from './ics';
import type { Occurrence } from '@cay-gia-pha/shared';

const occurrence = (over: Partial<Occurrence>): Occurrence => ({
  key: 'EVENT:e1:2026-10-18',
  kind: 'EVENT',
  eventId: 'e1',
  title: 'Giỗ cụ Tổ',
  date: '2026-10-18T02:00:00.000Z',
  ...over,
});
describe('buildIcs', () => {
  const ics = buildIcs(
    'Họ Nguyễn (demo)',
    [
      occurrence({}),
      occurrence({
        key: 'BIRTHDAY:p1:2026-11-08',
        kind: 'BIRTHDAY',
        eventId: undefined,
        personId: 'p1',
        title: 'Sinh nhật Lê Thu Hà',
        date: '2026-11-08T02:00:00.000Z',
        lunarLabel: 'ÂL mùng 9/9',
      }),
    ],
    new Date('2026-09-29T00:00:00Z'),
  );
  it('khung VCALENDAR + tên lịch', () => {
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('X-WR-CALNAME:Họ Nguyễn (demo)');
    expect(ics.trim().endsWith('END:VCALENDAR')).toBe(true);
  });
  it('VEVENT: UID từ key, DTSTART định dạng ICS, nhãn ÂL vào SUMMARY', () => {
    expect(ics).toContain('UID:EVENT:e1:2026-10-18@caygiapha');
    expect(ics).toContain('DTSTART:20261018T020000Z');
    expect(ics).toContain('SUMMARY:Sinh nhật Lê Thu Hà (ÂL mùng 9/9)');
  });
  it('dòng dài >75 octets được fold bằng CRLF + space', () => {
    const long = buildIcs('Họ Nguyễn', [occurrence({ title: 'Tên rất dài '.repeat(10) })]);
    const lines = long.split('\r\n');
    expect(lines.some((line) => line.startsWith(' '))).toBe(true);
    expect(lines.every((line) => Buffer.byteLength(line) <= 75)).toBe(true);
  });
});
