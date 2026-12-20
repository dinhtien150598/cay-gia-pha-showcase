'use client';
import { RoleGuard } from '@/components/admin/role-guard';
import RequestsPage from '@/app/requests/page';

// Console duyệt đề xuất — cùng view /requests nhưng bắt buộc ADMIN (review UI hiện theo role).
export default function AdminRequestsPage() {
  return (
    <RoleGuard roles={['ADMIN']}>
      <RequestsPage />
    </RoleGuard>
  );
}
