'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { SiteNav } from '@/components/site-nav';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { useSession } from '@/hooks/use-session';
import { api, ApiError, clearSession } from '@/lib/api';
import type { NotificationsResponse } from '@cay-gia-pha/shared';

type Preferences = { emailEnabled: boolean; eventReminders: boolean };

function PushButton() {
  const [state, setState] = useState<'idle' | 'on' | 'unsupported' | 'denied' | 'no-server'>(
    'idle',
  );
  const enable = async () => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window))
        return setState('unsupported');
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return setState('denied');
      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const { publicKey } = await api<{ publicKey: string | null }>('/notifications/push-key');
      if (!publicKey) return setState('no-server');
      const keyBytes = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
        c.charCodeAt(0),
      );
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes.buffer as ArrayBuffer,
      });
      const json = subscription.toJSON() as {
        endpoint: string;
        keys: { p256dh: string; auth: string };
      };
      await api('/notifications/push/subscribe', { method: 'POST', body: json });
      setState('on');
    } catch {
      setState('denied');
    }
  };
  return (
    <Button variant="outline" onClick={enable}>
      🔔 Bật thông báo trình duyệt
      {state === 'on'
        ? ' ✓'
        : state === 'unsupported'
          ? ' (trình duyệt không hỗ trợ)'
          : state === 'denied'
            ? ' (bị chặn)'
            : state === 'no-server'
              ? ' (server chưa cấu hình)'
              : ''}
    </Button>
  );
}

function PreferencesCard() {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  useEffect(() => {
    api<Preferences>('/auth/me/preferences')
      .then(setPrefs)
      .catch(() => undefined);
  }, []);
  const toggle = (key: keyof Preferences) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next); // optimistic
    api('/auth/me/preferences', { method: 'PATCH', body: { [key]: next[key] } }).catch(() =>
      setPrefs(prefs),
    );
  };
  if (!prefs) return null;
  return (
    <Card className="mb-6 flex flex-wrap items-center gap-6 p-5">
      <p className="text-sm font-semibold text-stone-700">Nhắc lịch của tôi:</p>
      {(
        [
          ['eventReminders', 'Nhắc sự kiện sắp tới'],
          ['emailEnabled', 'Gửi kèm email'],
        ] as const
      ).map(([key, label]) => (
        <label key={key} className="flex items-center gap-2 text-sm text-stone-700">
          <input
            checked={prefs[key]}
            className="accent-emerald-800"
            onChange={() => toggle(key)}
            type="checkbox"
          />
          {label}
        </label>
      ))}
    </Card>
  );
}

export default function NotificationsPage() {
  const router = useRouter();
  const { status } = useSession();
  const [data, setData] = useState<NotificationsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    api<NotificationsResponse>('/notifications')
      .then((rows) => {
        setData(rows);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Không tải được thông báo.');
      });
  }, [router]);
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
  }, [status, router]);
  useEffect(() => {
    if (status === 'authenticated') load();
  }, [status, load]);
  const readOne = (id: string) => api(`/notifications/${id}/read`, { method: 'PATCH' }).then(load);
  const readAll = () => api('/notifications/read-all', { method: 'POST' }).then(load);
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-6">
      <SiteNav />
      <PageHeader
        eyebrow="THÔNG BÁO"
        title={`Chưa đọc: ${data?.unreadCount ?? '…'}`}
        right={
          data && data.unreadCount > 0 ? (
            <Button variant="outline" onClick={readAll}>
              Đọc tất cả
            </Button>
          ) : undefined
        }
      />
      {error && <Notice>{error}</Notice>}
      {status === 'authenticated' && (
        <div className="mb-4">
          <PushButton />
        </div>
      )}
      {status === 'authenticated' && <PreferencesCard />}
      {data === null ? (
        <p className="text-stone-500">Đang tải…</p>
      ) : data.items.length === 0 ? (
        <EmptyState>
          Chưa có thông báo nào. Worker nhắc lịch sẽ tạo thông báo khi có sự kiện sắp diễn ra.
        </EmptyState>
      ) : (
        <div className="space-y-3 pb-16">
          {data.items.map((item) => (
            <Card
              key={item.id}
              className={`p-5 ${item.readAt ? 'opacity-60' : 'border-emerald-800/25'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-stone-900">{item.title}</h2>
                  <p className="mt-1 text-sm text-stone-600">{item.body}</p>
                  <p className="mt-2 text-xs text-stone-400">
                    {new Date(item.createdAt).toLocaleString('vi-VN')}
                    {item.channel === 'EMAIL' && ' · đã gửi email'}
                  </p>
                </div>
                {!item.readAt && (
                  <Button
                    variant="outline"
                    className="shrink-0 px-3 py-2 text-xs"
                    onClick={() => readOne(item.id)}
                  >
                    Đánh dấu đã đọc
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
