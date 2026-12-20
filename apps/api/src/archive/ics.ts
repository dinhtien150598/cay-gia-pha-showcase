// Sinh lịch ICS (RFC 5545) từ occurrences — nạp vào Google Calendar/Apple Calendar.
// Hàm THUẦN. Mỗi occurrence là một VEVENT (đã quy đổi dương lịch, không dùng RRULE).

import type { Occurrence } from '@cay-gia-pha/shared';

// Escape text theo RFC 5545: \ , ; và xuống dòng.
function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}
// 2026-10-18T02:00:00.000Z → 20261018T020000Z
function icsDateTime(iso: string): string {
  return `${iso.replace(/[-:]/g, '').slice(0, 15)}Z`;
}
// Dòng dài hơn 75 octets phải fold bằng CRLF + dấu cách (RFC 5545 §3.1).
// Cắt theo BYTE (TextEncoder) — cắt theo code-unit sẽ làm dòng vẫn vượt 75 byte với ký tự Unicode.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
function fold(line: string): string[] {
  const bytes = encoder.encode(line);
  if (bytes.length <= 75) return [line];
  const out: string[] = [];
  let offset = 0;
  let first = true;
  while (offset < bytes.length) {
    let end = Math.min(offset + (first ? 75 : 74), bytes.length);
    while (end > offset && (bytes[end] & 0xc0) === 0x80) end--; // không cắt giữa ký tự UTF-8
    out.push((first ? '' : ' ') + decoder.decode(bytes.slice(offset, end)));
    first = false;
    offset = end;
  }
  return out;
}

export function buildIcs(
  calendarName: string,
  occurrences: Occurrence[],
  now = new Date(),
): string {
  const stamp = icsDateTime(now.toISOString());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CayGiaPha//VI',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeText(calendarName)}`,
  ];
  for (const occurrence of occurrences) {
    const start = new Date(occurrence.date);
    const end = new Date(start.getTime() + 3600_000); // mặc định 1 giờ
    const summary = occurrence.lunarLabel
      ? `${occurrence.title} (${occurrence.lunarLabel})`
      : occurrence.title;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${occurrence.key}@caygiapha`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsDateTime(start.toISOString())}`,
      `DTEND:${icsDateTime(end.toISOString())}`,
      `SUMMARY:${escapeText(summary)}`,
      `DESCRIPTION:${escapeText(occurrence.kind === 'EVENT' ? 'Sự kiện dòng họ' : 'Tự động từ hồ sơ người')}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR', '');
  return lines.flatMap(fold).join('\r\n');
}
