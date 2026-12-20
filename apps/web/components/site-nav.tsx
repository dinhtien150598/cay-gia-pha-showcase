'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { clearSession } from '@/lib/api';
import { NotificationBell } from '@/components/notification-bell';
import { useFamilies } from '@/hooks/use-families';
import { useSession } from '@/hooks/use-session';
export function SiteNav({ right }: { right?: React.ReactNode }) {
  const router = useRouter();
  const { status, user } = useSession();
  const { role } = useFamilies();
  const logout = () => {
    clearSession();
    router.replace('/login');
  };
  return (
    <nav className="flex h-20 items-center justify-between border-b border-stone-200">
      <Link className="font-serif text-xl font-semibold" href="/">
        🌳 Cây Gia Phả
      </Link>
      <div className="flex items-center gap-3">
        {right}
        {status === 'authenticated' && user ? (
          <>
            <Link className="text-sm text-stone-600 hover:text-emerald-900" href="/tree">
              Cây
            </Link>
            <Link className="text-sm text-stone-600 hover:text-emerald-900" href="/calendar">
              Lịch
            </Link>
            <Link className="text-sm text-stone-600 hover:text-emerald-900" href="/search">
              Tìm kiếm
            </Link>
            <Link className="text-sm text-stone-600 hover:text-emerald-900" href="/gallery">
              Lưu trữ
            </Link>
            {role === 'MEMBER' && (
              <Link className="text-sm text-stone-600 hover:text-emerald-900" href="/requests">
                Đề xuất của tôi
              </Link>
            )}
            {role === 'EDITOR' && (
              <Link className="text-sm text-stone-600 hover:text-emerald-900" href="/admin/history">
                Nhật ký
              </Link>
            )}
            {role === 'ADMIN' && (
              <Link
                className="rounded-md bg-emerald-800 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-900"
                href="/admin"
              >
                Quản trị
              </Link>
            )}
            <NotificationBell />
            <Link
              className="flex items-center gap-2 text-sm text-stone-600 hover:text-emerald-900"
              href="/profile"
              title="Trang cá nhân"
            >
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img alt="" className="size-7 rounded-full object-cover" src={user.avatarUrl} />
              ) : (
                <span className="flex size-7 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                  {user.displayName.charAt(0)}
                </span>
              )}
              {user.displayName}
            </Link>
            <button
              className="text-sm font-semibold text-emerald-900 hover:underline"
              onClick={logout}
              type="button"
            >
              Đăng xuất
            </button>
          </>
        ) : (
          <Link
            className="rounded-lg border border-emerald-800/25 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
            href="/login"
          >
            Đăng nhập
          </Link>
        )}
      </div>
    </nav>
  );
}
