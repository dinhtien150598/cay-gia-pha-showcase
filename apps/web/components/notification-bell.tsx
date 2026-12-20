'use client';
import { Bell } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, getToken } from '@/lib/api';
import type { NotificationsResponse } from '@cay-gia-pha/shared';

// Chuông thông báo trong SiteNav:poll 60s lấy số chưa đọc. Chỉ chạy khi đã có token (tránh gọi khi chưa đăng nhập).
export function NotificationBell() {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval>;
    const poll = () => {
      if (!getToken()) return;
      api<NotificationsResponse>('/notifications')
        .then((rows) => {
          if (!cancelled) setUnread(rows.unreadCount);
        })
        .catch(() => undefined);
    };
    poll();
    timer = setInterval(poll, 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);
  return (
    <Link
      className="relative rounded-lg p-2 text-emerald-900 hover:bg-emerald-50"
      href="/notifications"
      aria-label="Thông báo"
    >
      <Bell size={18} />
      {unread > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  );
}
