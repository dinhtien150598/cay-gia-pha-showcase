'use client';
import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { api, ApiError, setSession } from '@/lib/api';
import type { AuthResponse } from '@cay-gia-pha/shared';

function InviteForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!token) setError('Thiếu token lời mời — hãy mở đúng đường dẫn trong email mời.');
  }, [token]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const session = await api<AuthResponse>('/auth/register', {
        method: 'POST',
        body: { token, displayName, password },
      });
      setSession(session.accessToken, session.refreshToken, session.user);
      router.replace('/tree');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không kết nối được máy chủ.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <h1 className="font-serif text-4xl text-emerald-950">Chấp nhận lời mời</h1>
      <p className="mt-2 text-sm text-stone-600">
        Tạo mật khẩu để tham gia dòng họ. Email của bạn đã có trong lời mời.
      </p>
      <form className="mt-8 space-y-4" onSubmit={submit}>
        <label className="block">
          <span className="text-sm font-semibold text-stone-700">Tên hiển thị</span>
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Nguyễn Văn A"
          />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-stone-700">Mật khẩu (tối thiểu 8 ký tự)</span>
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </label>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        <button
          className="w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
          disabled={busy || !token}
          type="submit"
        >
          {busy ? 'Đang tạo…' : 'Tham gia dòng họ'}
        </button>
      </form>
    </main>
  );
}
export default function InvitePage() {
  return (
    <Suspense>
      <InviteForm />
    </Suspense>
  );
}
