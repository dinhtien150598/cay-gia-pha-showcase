// Parser CSV thuần (RFC4180-lite): hiểu dấu ngoặc kép, "" escape, CRLF.
// Tự sniff dấu phân cách , hoặc ; (Excel tiếng Việt hay xuất bằng ;).
// Dùng cho nhập người từ CSV — hàm thuần, không phụ thuộc Nest/Prisma.

export function detectDelimiter(content: string): ',' | ';' {
  const firstLine = content.split(/\r?\n/, 1)[0] ?? '';
  // Đếm ngoài ngoặc kép: csv đơn giản, đếm thô là đủ để sniff.
  const commas = (firstLine.match(/,/g) ?? []).length;
  const semicolons = (firstLine.match(/;/g) ?? []).length;
  return semicolons > commas ? ';' : ',';
}

export function parseCsv(content: string, delimiter?: string): string[][] {
  const delimiterUsed = delimiter ?? detectDelimiter(content);
  const text = content.replace(/^﻿/, ''); // BOM của Excel
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += char;
      continue;
    }
    if (char === '"') inQuotes = true;
    else if (char === delimiterUsed) {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    } else if (char !== '\r') field += char;
  }
  // Dòng cuối không kết thúc bằng newline.
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === '')); // bỏ dòng trắng
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const normalize = (value: string) => value.trim();

export type PersonCsvRow = {
  fullName: string;
  gender?: string;
  birthDate?: string;
  deathDate?: string;
  hometown?: string;
  biography?: string;
  isLiving: boolean;
};

// Chuyển mảng header + dòng dữ liệu thành object; trả lỗi theo số dòng (bắt đầu từ 2 vì dòng 1 là header).
export function parsePersonRows(content: string): { rows: { line: number; row: PersonCsvRow }[] } {
  const table = parseCsv(content);
  if (!table.length) throw new Error('File CSV trống.');
  const header = table[0].map((h) => normalize(h).toLowerCase());
  if (!header.includes('fullname')) throw new Error('Header phải có cột fullName (dòng đầu tiên).');
  const index = (name: string) => header.indexOf(name);
  const rows: { line: number; row: PersonCsvRow }[] = [];
  for (let i = 1; i < table.length; i++) {
    const cells = table[i];
    const at = (name: string) => {
      const position = index(name);
      return position >= 0 && position < cells.length ? normalize(cells[position]) : '';
    };
    const fullName = at('fullname');
    if (!fullName) continue; // dòng trống tên: bỏ, không tính lỗi
    const row: PersonCsvRow = {
      fullName,
      isLiving: !['0', 'false', 'không', 'khong'].includes(at('isliving').toLowerCase()),
    };
    for (const [key, column] of [
      ['gender', 'gender'],
      ['hometown', 'hometown'],
      ['biography', 'biography'],
    ] as const) {
      const value = at(column);
      if (value) row[key] = value;
    }
    for (const key of ['birthDate', 'deathDate'] as const) {
      const value = at(key.toLowerCase());
      if (!value) continue;
      if (!DATE_RE.test(value))
        throw new Error(`Dòng ${i + 1}: ${key} phải dạng YYYY-MM-DD (thấy "${value}").`);
      row[key] = value;
    }
    rows.push({ line: i + 1, row });
  }
  return { rows };
}
