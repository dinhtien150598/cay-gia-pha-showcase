'use client';
// Pattern dùng chung: mọi trang cần "dòng họ hiện tại + vai trò" đều đi qua hook này —
// thay cho khối fetch /families + redirect 401 lặp lại ở từng trang.
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import type { FamilyWithRole } from '@cay-gia-pha/shared';

export function useFamilies() {
  const router = useRouter();
  const [families, setFamilies] = useState<FamilyWithRole[] | null>(null);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const role = families?.find((f) => f.id === familyId)?.myRole ?? 'MEMBER';
  useEffect(() => {
    if (retryTick === -1) return; // đã redirect về /login
    let cancelled = false;
    // `pnpm dev` bật web trước API vài giây — fetch fail sẽ TỰ THỬ LẠI (tối đa 3 lần,
    // cách 1.5s) thay vì kẹt spinner vĩnh viễn.
    const attempt = async (left: number): Promise<void> => {
      try {
        const rows = await api<FamilyWithRole[]>('/families');
        if (cancelled) return;
        setFamilies(rows);
        setFamilyId((current) => current ?? rows[0]?.id ?? null);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        // 401 ở đây = refresh token cũng đã chết — KHÔNG tự đá ra login (tránh race
        // khi API vừa restart); useSession thấy kho trống sẽ đưa về /login đúng lúc.
        if (left > 0) {
          setError(`Không kết nối được máy chủ — thử lại (${left})…`);
          await new Promise((r) => setTimeout(r, 1500));
          if (!cancelled) return attempt(left - 1);
        } else setError(err instanceof ApiError ? err.message : 'Không tải được dòng họ.');
      }
    };
    void attempt(3);
    return () => {
      cancelled = true;
    };
  }, [router, retryTick]);
  const retry = useCallback(() => setRetryTick((t) => (t === -1 ? 0 : t + 1)), []);
  return { families, familyId, setFamilyId, role, error, retry };
}
