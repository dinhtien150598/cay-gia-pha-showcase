'use client';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { api, ApiError, setSession } from '@/lib/api';
import type { AuthResponse } from '@cay-gia-pha/shared';
export default function LoginPage() {
  const router = useRouter();
  const [remember, setRemember] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const session = await api<AuthResponse>('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setSession(session.accessToken, session.refreshToken, session.user, remember);
      router.push('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không kết nối được máy chủ.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <h1 className="font-serif text-4xl text-emerald-950">Đăng nhập</h1>
      <p className="mt-2 text-sm text-stone-600">Dùng email dòng họ đã được mời của bạn.</p>
      <form className="mt-8 space-y-4" onSubmit={submit}>
        <label className="block">
          <span className="text-sm font-semibold text-stone-700">Email</span>
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@email.com"
          />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-stone-700">Mật khẩu</span>
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-stone-700">
          <input
            checked={remember}
            className="accent-emerald-800"
            onChange={(e) => setRemember(e.target.checked)}
            type="checkbox"
          />
          Ghi nhớ đăng nhập trên máy này (30 ngày)
        </label>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        <button
          className="w-full rounded-lg bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
          disabled={busy}
          type="submit"
        >
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
      <p className="mt-6 text-xs leading-5 text-stone-500">
        Chưa có tài khoản? Hỏi quản trị dòng họ gửi lời mời, rồi mở đường dẫn trong thư mời để tạo
        mật khẩu.
      </p>
    </main>
  );
}
