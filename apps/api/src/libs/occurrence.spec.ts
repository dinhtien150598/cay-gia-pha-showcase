import { describe, expect, it } from 'vitest';
import { expandOccurrences, type ExpandEvent, type ExpandPerson } from './occurrence';

// fromDate dựng từ chuỗi +07 để cố định múi giờ test.
const from = (iso: string) => new Date(`${iso}T00:00:00+07:00`);
const event = (overrides: Partial<ExpandEvent>): ExpandEvent => ({
  id: 'e1',
  title: 'Giỗ cụ Tổ',
  startsAt: from('2020-10-20'),
  isAnnual: true,
  ...overrides,
});
const person = (overrides: Partial<ExpandPerson>): ExpandPerson => ({
  id: 'p1',
  fullName: 'Nguyễn Văn Tổ',
  isLiving: false,
  birthDate: from('1930-02-10'),
  deathDate: from('2006-09-15'),
  ...overrides,
});

describe('expandOccurrences — event', () => {
  it('annual SOLAR (không rule): lặp theo month/day của startsAt, giữ giờ', () => {
    const rows = expandOccurrences({
      events: [event({ startsAt: from('2020-10-20T18:30'.slice(0, 10)) })],
      persons: [],
      fromDate: from('2026-10-01'),
      days: 30,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].key).toBe('EVENT:e1:2026-10-20');
    expect(rows[0].date.toISOString()).toBe(from('2026-10-20').toISOString());
  });
  it('rule LUNAR 1/1 → 17/02/2026 (Tết — fixture lịch sử) + nhãn ÂL', () => {
    const rows = expandOccurrences({
      events: [
        event({
          startsAt: from('2020-01-01'),
          calendarRule: { kind: 'LUNAR', month: 1, day: 1, timezone: 'Asia/Ho_Chi_Minh' },
        }),
      ],
      persons: [],
      fromDate: from('2026-02-01'),
      days: 28,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].key).toBe('EVENT:e1:2026-02-17');
    expect(rows[0].lunarLabel).toBe('ÂL mùng 1/1');
  });
  it('rule ÂL 15/12 (rằm Chạp): ÂL 15/12/2026 = 22/01/2027 — cửa sổ vắt năm vẫn bắt được', () => {
    const rows = expandOccurrences({
      events: [
        event({
          startsAt: from('2020-01-01'),
          calendarRule: { kind: 'LUNAR', month: 12, day: 15, timezone: 'Asia/Ho_Chi_Minh' },
        }),
      ],
      persons: [],
      fromDate: from('2026-12-20'),
      days: 60,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].key).toBe('EVENT:e1:2027-01-22');
  });
  it('rule SOLAR lệch startsAt → rule thắng', () => {
    const rows = expandOccurrences({
      events: [
        event({
          startsAt: from('2020-05-05'),
          calendarRule: { kind: 'SOLAR', month: 6, day: 15, timezone: 'Asia/Ho_Chi_Minh' },
        }),
      ],
      persons: [],
      fromDate: from('2026-06-01'),
      days: 30,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].key).toBe('EVENT:e1:2026-06-15');
  });
  it('có rule nhưng isAnnual=false → vẫn coi là lặp năm', () => {
    const rows = expandOccurrences({
      events: [
        event({
          isAnnual: false,
          calendarRule: { kind: 'LUNAR', month: 9, day: 9, timezone: 'Asia/Ho_Chi_Minh' },
        }),
      ],
      persons: [],
      fromDate: from('2026-10-01'),
      days: 40,
    });
    expect(rows).toHaveLength(1);
  });
  it('one-off: trong cửa sổ thì nhận, ngoài thì bỏ', () => {
    const inWindow = expandOccurrences({
      events: [event({ isAnnual: false, startsAt: from('2026-10-10') })],
      persons: [],
      fromDate: from('2026-10-01'),
      days: 30,
    });
    const outWindow = expandOccurrences({
      events: [event({ isAnnual: false })],
      persons: [],
      fromDate: from('2025-01-01'),
      days: 30,
    });
    expect(inWindow).toHaveLength(1);
    expect(outWindow).toHaveLength(0);
  });
  it('days=60 vắt 31/12 không sinh trùng key', () => {
    const rows = expandOccurrences({
      events: [event({})],
      persons: [],
      fromDate: from('2026-11-15'),
      days: 60,
    });
    const keys = rows.map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
describe('expandOccurrences — virtual từ Person', () => {
  it('người sống + birthDate → BIRTHDAY; người mất + deathDate → giỗ', () => {
    const birthdayWindow = expandOccurrences({
      events: [],
      persons: [person({ isLiving: true })],
      fromDate: from('2026-02-01'),
      days: 20,
    });
    const anniversaryWindow = expandOccurrences({
      events: [],
      persons: [person({})],
      fromDate: from('2026-09-01'),
      days: 30,
    });
    expect(birthdayWindow.map((r) => r.key)).toContain('BIRTHDAY:p1:2026-02-10');
    expect(birthdayWindow[0].title).toBe('Sinh nhật Nguyễn Văn Tổ');
    expect(anniversaryWindow.map((r) => r.key)).toContain('DEATH_ANNIVERSARY:p1:2026-09-15');
    expect(anniversaryWindow[0].title).toBe('Giỗ Nguyễn Văn Tổ');
  });
  it('người mất không deathDate → không sinh gì', () => {
    const rows = expandOccurrences({
      events: [],
      persons: [person({ deathDate: null })],
      fromDate: from('2026-09-01'),
      days: 30,
    });
    expect(rows.filter((r) => r.kind === 'DEATH_ANNIVERSARY')).toHaveLength(0);
  });
  it('sort theo ngày tăng dần', () => {
    const rows = expandOccurrences({
      events: [event({})],
      persons: [person({})],
      fromDate: from('2026-02-01'),
      days: 300,
    });
    for (let i = 1; i < rows.length; i++)
      expect(rows[i].date.getTime()).toBeGreaterThanOrEqual(rows[i - 1].date.getTime());
  });
});
