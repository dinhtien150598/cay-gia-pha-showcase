import { convertLunar2Solar } from './lunar';

// Mở rộng sự kiện/hồ sơ thành các ngày diễn ra cụ thể trong một cửa sổ thời gian.
// Hàm THUẦN — không import NestJS/Prisma, dùng chung giữa API (lịch web) và worker (nhắc lịch).

export type OccurrenceKind = 'EVENT' | 'BIRTHDAY' | 'DEATH_ANNIVERSARY';
export type Occurrence = {
  key: string; // `${kind}:${sourceId}:${yyyy-mm-dd}` — deterministic, dedupe notification dựa vào đây
  kind: OccurrenceKind;
  eventId?: string;
  personId?: string;
  title: string;
  date: Date;
  lunarLabel?: string;
};
export type ExpandEvent = {
  id: string;
  title: string;
  startsAt: Date;
  isAnnual: boolean;
  calendarRule?: { kind: 'SOLAR' | 'LUNAR'; month: number; day: number; timezone: string } | null;
};
export type ExpandPerson = {
  id: string;
  fullName: string;
  isLiving: boolean;
  birthDate: Date | null;
  deathDate: Date | null;
};
const VN_TZ_MS = 7 * 3600_000;
const DAY_MS = 86_400_000;

// Phần lịch VN của một instant: cộng 7h rồi đọc qua getUTC* — không dùng toISOString().slice (trôi ngày).
export function vnParts(date: Date) {
  const shifted = new Date(date.getTime() + VN_TZ_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
  };
}
const pad = (n: number) => String(n).padStart(2, '0');
export function vnDateString(date: Date): string {
  const p = vnParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}
// Dựng instant từ ngày/giờ VN (giờ +07).
function vnDate(year: number, month: number, day: number, hours = 0, minutes = 0): Date {
  return new Date(`${year}-${pad(month)}-${pad(day)}T${pad(hours)}:${pad(minutes)}:00+07:00`);
}
function lunarLabel(month: number, day: number): string {
  return day <= 10 ? `ÂL mùng ${day}/${month}` : `ÂL ${day}/${month}`;
}

// "Năm phù hợp": quét 3 năm ứng viên (Y-1, Y, Y+1 với Y = năm VN của fromDate) rồi lọc cửa sổ —
// bắt buộc quét Y-1 cho ÂL tháng 11–12 đổ sang tháng 1 dương năm sau; mỗi (month, day) cách
// ≥354 ngày nên cửa sổ ≤180 ngày không thể sinh trùng key.
export function expandOccurrences(input: {
  events: ExpandEvent[];
  persons: ExpandPerson[];
  fromDate: Date;
  days: number;
}): Occurrence[] {
  const windowEnd = input.fromDate.getTime() + input.days * DAY_MS;
  const inWindow = (date: Date) =>
    date.getTime() >= input.fromDate.getTime() && date.getTime() < windowEnd;
  const results: Occurrence[] = [];
  const y = vnParts(input.fromDate).year;
  for (const event of input.events) {
    const rule = event.calendarRule;
    const repeats = Boolean(rule) || event.isAnnual;
    if (!repeats) {
      if (inWindow(event.startsAt))
        results.push({
          key: `EVENT:${event.id}:${vnDateString(event.startsAt)}`,
          kind: 'EVENT',
          eventId: event.id,
          title: event.title,
          date: event.startsAt,
        });
      continue;
    }
    const startParts = vnParts(event.startsAt);
    for (const year of [y - 1, y, y + 1]) {
      let date: Date | null = null;
      let label: string | undefined;
      if (rule?.kind === 'LUNAR') {
        const solar = convertLunar2Solar(rule.day, rule.month, year, false, 7);
        if (solar) {
          date = vnDate(solar.yyyy, solar.mm, solar.dd, startParts.hours, startParts.minutes);
          label = lunarLabel(rule.month, rule.day);
        }
      } else {
        const month = rule?.kind === 'SOLAR' ? rule.month : startParts.month;
        const day = rule?.kind === 'SOLAR' ? rule.day : startParts.day;
        date = vnDate(year, month, day, startParts.hours, startParts.minutes);
      }
      if (date && inWindow(date))
        results.push({
          key: `EVENT:${event.id}:${vnDateString(date)}`,
          kind: 'EVENT',
          eventId: event.id,
          title: event.title,
          date,
          ...(label ? { lunarLabel: label } : {}),
        });
    }
  }
  for (const person of input.persons) {
    const anchors: { kind: OccurrenceKind; date: Date | null; title: string }[] = [];
    if (person.isLiving && person.birthDate)
      anchors.push({
        kind: 'BIRTHDAY',
        date: person.birthDate,
        title: `Sinh nhật ${person.fullName}`,
      });
    if (!person.isLiving && person.deathDate)
      anchors.push({
        kind: 'DEATH_ANNIVERSARY',
        date: person.deathDate,
        title: `Giỗ ${person.fullName}`,
      });
    for (const anchor of anchors) {
      if (!anchor.date) continue;
      const parts = vnParts(anchor.date);
      for (const year of [y - 1, y, y + 1]) {
        const date = vnDate(year, parts.month, parts.day, 9, 0); // mốc mặc định 09:00 +07
        if (inWindow(date))
          results.push({
            key: `${anchor.kind}:${person.id}:${vnDateString(date)}`,
            kind: anchor.kind,
            personId: person.id,
            title: anchor.title,
            date,
          });
      }
    }
  }
  return results.sort((a, b) => a.date.getTime() - b.date.getTime());
}
