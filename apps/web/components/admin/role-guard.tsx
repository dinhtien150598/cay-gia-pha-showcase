'use client';
// Guard vùng /admin: chờ session + role sẵn sàng, không đúng vai trò → đá về trang chủ.
// Pattern giống useSession: redirect do hook gọi, trang chỉ cần bọc <RoleGuard>.
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useFamilies } from '@/hooks/use-families';
import { useSession } from '@/hooks/use-session';
import type { Role } from '@cay-gia-pha/shared';

export function useRoleGuard(roles: Role[]) {
  const router = useRouter();
  const { status } = useSession();
  const { families, role } = useFamilies();
  const ready = status === 'authenticated' && families !== null;
  const allowed = ready && roles.includes(role);
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
    else if (ready && !allowed) router.replace('/');
  }, [status, ready, allowed, router]);
  return { ready, allowed, role };
}
export function RoleGuard({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { ready, allowed } = useRoleGuard(roles);
  if (!ready || !allowed)
    return (
      <div className="flex h-[60vh] items-center justify-center text-stone-500">
        {ready ? 'Bạn không có quyền truy cập trang này.' : 'Đang kiểm tra quyền…'}
      </div>
    );
  return <>{children}</>;
}
