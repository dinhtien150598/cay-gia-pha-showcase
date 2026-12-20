'use client';
import { Camera } from 'lucide-react';
import { ChangeEvent, useRef, useState } from 'react';
import { apiUpload, ApiError } from '@/lib/api';

// Nút máy ảnh upload ảnh — dùng chung mọi đối tượng (hồ sơ người, avatar user):
// truyền `path` là endpoint multipart, component lo chọn file + gọi apiUpload + báo lỗi.
export function AvatarUpload({
  path,
  onDone,
  title = 'Đổi ảnh',
}: {
  path: string;
  onDone(): void;
  title?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const change = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      await apiUpload(path, file);
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tải được ảnh.');
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  };
  return (
    <span className="relative inline-flex">
      <button
        aria-label={title}
        className="absolute -bottom-1 -right-1 flex size-7 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 shadow hover:text-emerald-800"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        title={title}
        type="button"
      >
        <Camera size={14} />
      </button>
      <input
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={change}
        ref={inputRef}
        type="file"
      />
      {error && <span className="absolute left-9 top-0 w-44 text-xs text-red-700">{error}</span>}
    </span>
  );
}
