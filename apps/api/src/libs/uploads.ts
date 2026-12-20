import * as fs from 'node:fs/promises';
import * as path from 'node:path';

// Helper dùng chung cho mọi upload (avatar, file tư liệu, ảnh album):
// ghi file vào apps/api/uploads/ và trả URL tĩnh /uploads/<tên>.
// Tên file có prefix + timestamp — không ghi đè file cũ; xoá file dùng removeUpload.
export async function saveToUploads(
  prefix: string,
  filename: string,
  buffer: Buffer,
): Promise<string> {
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  await fs.mkdir(uploadsDir, { recursive: true });
  const ext = path.extname(filename || '').toLowerCase() || '.bin';
  const stored = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
  await fs.writeFile(path.join(uploadsDir, stored), buffer);
  return `/uploads/${stored}`;
}
// Xoá file upload (best effort — file đã mất không làm lỗi nghiệp vụ).
export async function removeUpload(fileUrl: string | null | undefined) {
  if (!fileUrl?.startsWith('/uploads/')) return;
  try {
    await fs.unlink(path.resolve(process.cwd(), fileUrl));
  } catch {
    /* file không tồn tại — bỏ qua */
  }
}
