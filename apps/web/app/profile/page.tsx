'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AvatarUpload } from '@/components/ui/avatar-upload';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { useSession } from '@/hooks/use-session';
import { api, updateStoredUser, ApiError, clearSession } from '@/lib/api';
import type { MeResponse } from '@cay-gia-pha/shared';

// Trang cá nhân: đổi ảnh đại diện + tên hiển thị. Email và vai trò chỉ xem.
export default function ProfilePage() {
  const router = useRouter();
  const { status } = useSession();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => {
    api<MeResponse>('/auth/me')
      .then((data) => {
        setMe(data);
        setDisplayName(data.displayName);
        updateStoredUser({
          id: data.id,
          email: data.email,
          displayName: data.displayName,
          avatarUrl: data.avatarUrl,
        });
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          // Token trỏ tới user không còn tồn tại (DB dev đã reset) — phiên chết thật.
          clearSession();
          router.replace('/login');
        }
      });
  };
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
  }, [status, router]);
  useEffect(() => {
    if (status === 'authenticated') load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
  const saveName = async () => {
    setError(null);
    setNotice(null);
    try {
      const data = await api<MeResponse>('/auth/me', {
        method: 'PATCH',
        body: { displayName: displayName.trim() },
      });
      setMe(data);
      updateStoredUser({
        id: data.id,
        email: data.email,
        displayName: data.displayName,
        avatarUrl: data.avatarUrl,
      });
      setNotice('Đã lưu tên hiển thị.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không lưu được.');
    }
  };
  const role = me?.memberships[0]?.role;
  return (
    <main className="mx-auto min-h-screen max-w-xl px-6">
      <nav className="flex h-20 items-center justify-between border-b border-stone-200">
        <Link className="font-semibold" href="/">
          ← Cây Gia Phả
        </Link>
        <span className="text-sm text-stone-500">Cá nhân</span>
      </nav>
      <PageHeader eyebrow="CÁ NHÂN" title="Thông tin của bạn" />
      {error && <Notice className="mb-3">{error}</Notice>}
      {notice && (
        <Notice className="mb-3" tone="success">
          {notice}
        </Notice>
      )}
      {me ? (
        <Card className="space-y-5 p-6">
          <div className="flex items-center gap-4">
            <div className="relative">
              {me.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={me.displayName}
                  className="size-20 rounded-full object-cover"
                  src={me.avatarUrl}
                />
              ) : (
                <div className="flex size-20 items-center justify-center rounded-full bg-emerald-100 font-serif text-3xl text-emerald-800">
                  {me.displayName.charAt(0)}
                </div>
              )}
              <div className="absolute -bottom-1 -right-1">
                <AvatarUpload onDone={load} path="/auth/me/avatar" title="Đổi ảnh đại diện" />
              </div>
            </div>
            <div>
              <p className="font-serif text-xl">{me.displayName}</p>
              <p className="text-sm text-stone-600">{me.email}</p>
              <p className="mt-1 text-xs text-stone-500">Bấm máy ảnh để đổi ảnh đại diện</p>
            </div>
          </div>
          <Field label="Tên hiển thị">
            <input
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800"
              onChange={(e) => setDisplayName(e.target.value)}
              value={displayName}
            />
          </Field>
          <Button disabled={!displayName.trim()} onClick={saveName}>
            Lưu thay đổi
          </Button>
          {role && (
            <p className="text-xs text-stone-500">
              Vai trò trong dòng họ: {role}. Quản lý tuỳ chọn nhắc lịch ở trang{' '}
              <a className="text-emerald-900 underline" href="/notifications">
                Thông báo
              </a>
              .
            </p>
          )}
        </Card>
      ) : (
        <p className="text-stone-500">Đang tải…</p>
      )}
    </main>
  );
}
