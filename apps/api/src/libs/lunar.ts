// Âm lịch Việt Nam — cài đặt thuật toán Hồ Ngọc Đức (chuẩn de-facto của âm lịch VN,
// chính xác trong khoảng 1800–2199, múi giờ mặc định UTC+7).
// Không dùng npm: lunar-typescript tính theo âm lịch Trung Quốc, có thể lệch ±1 ngày so với VN.
// Tham khảo: https://www.informatik.uni-leipzig.de/~duc/amlich/calrules.html

const PI = Math.PI;

function jdFromGregorian(dd: number, mm: number, yy: number): number {
  const a = Math.floor((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd =
    dd +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045;
  if (jd < 2299161) jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
  return jd;
}
function jdToDate(jd: number): { dd: number; mm: number; yyyy: number } {
  let b = 0;
  let c = jd + 32082;
  if (jd > 2299160) {
    const a = jd + 32044;
    b = Math.floor((4 * a + 3) / 146097);
    c = a - Math.floor((b * 146097) / 4);
  }
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return {
    dd: e - Math.floor((153 * m + 2) / 5) + 1,
    mm: m + 3 - 12 * Math.floor(m / 10),
    yyyy: b * 100 + d - 4800 + Math.floor(m / 10),
  };
}
// Sóc trăng mới thứ k kể từ tân nguyệt 06/01/2000.
function getNewMoonDay(k: number, timeZone: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 -= 0.4068 * Math.sin(Mpr * dr) + (0.0161 * T - 0.0004) * Math.sin(Mpr * dr);
  C1 += 0.0104 * Math.sin(2 * dr * Mpr) - 0.0051 * Math.sin(Mpr * dr + M * dr);
  C1 -= 0.0074 * Math.sin(Mpr * dr - M * dr) + 0.0004 * Math.sin(2 * dr * F + Mpr * dr);
  C1 -= 0.0004 * Math.sin(2 * dr * F - Mpr * dr) + 0.0006 * Math.sin(2 * dr * F + Mpr * dr);
  const delta =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return Math.floor(Jd1 + C1 - delta + 0.5 + timeZone / 24);
}
// Kinh độ Mặt Trời tại thời điểm jdn (chia 6 cung — dùng để xác định tháng 11 âm lịch).
function getSunLongitude(jdn: number, timeZone: number): number {
  const T = (jdn - 2451545.5 - timeZone / 24) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L -= PI * 2 * Math.floor(L / (PI * 2));
  return Math.floor((L / PI) * 6);
}
// Ngày đầu tháng 11 âm lịch của năm dương yy.
function getLunarMonth11(yy: number, timeZone: number): number {
  const off = jdFromGregorian(31, 12, yy) - 2415021;
  const k = Math.floor(off / 29.530588853);
  let newMoon = getNewMoonDay(k, timeZone);
  if (getSunLongitude(newMoon, timeZone) >= 9) newMoon = getNewMoonDay(k - 1, timeZone);
  return newMoon;
}
// Vị trí tháng nhuận giữa hai tháng 11 âm lịch liền nhau.
function getLeapMonthOffset(a11: number, timeZone: number): number {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  do {
    last = arc;
    i++;
    arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  } while (arc !== last && i < 14);
  return i - 1;
}
export type LunarDate = { day: number; month: number; year: number; leap: boolean };
export function convertSolar2Lunar(dd: number, mm: number, yyyy: number, timeZone = 7): LunarDate {
  const dayNumber = jdFromGregorian(dd, mm, yyyy);
  const k = Math.floor((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, timeZone);
  if (monthStart > dayNumber) monthStart = getNewMoonDay(k, timeZone);
  let a11 = getLunarMonth11(yyyy, timeZone);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = yyyy;
    a11 = getLunarMonth11(yyyy - 1, timeZone);
  } else {
    lunarYear = yyyy + 1;
    b11 = getLunarMonth11(yyyy + 1, timeZone);
  }
  const lunarDay = dayNumber - monthStart + 1;
  const diff = Math.floor((monthStart - a11) / 29);
  let leap = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) leap = true;
    }
  }
  if (lunarMonth > 12) lunarMonth -= 12;
  if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;
  return { day: lunarDay, month: lunarMonth, year: lunarYear, leap };
}
export function convertLunar2Solar(
  day: number,
  month: number,
  year: number,
  leap = false,
  timeZone = 7,
): { dd: number; mm: number; yyyy: number } | null {
  let a11: number;
  let b11: number;
  if (month < 11) {
    a11 = getLunarMonth11(year - 1, timeZone);
    b11 = getLunarMonth11(year, timeZone);
  } else {
    a11 = getLunarMonth11(year, timeZone);
    b11 = getLunarMonth11(year + 1, timeZone);
  }
  const k = Math.floor(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  let off = month - 11;
  if (off < 0) off += 12;
  if (b11 - a11 > 365) {
    const leapOff = getLeapMonthOffset(a11, timeZone);
    let leapMonth = leapOff - 2;
    if (leapMonth < 0) leapMonth += 12;
    if (leap && month !== leapMonth) return null; // năm này không có tháng nhuận đó
    if (leap || off >= leapOff) off += 1;
  }
  return jdToDate(getNewMoonDay(k + off, timeZone) + day - 1);
}
