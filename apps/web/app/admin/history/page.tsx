'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/admin/role-guard';
import { SiteNav } from '@/components/site-nav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { useFamilies } from '@/hooks/use-families';
import { useSession } from '@/hooks/use-session';
import { api, ApiError, clearSession } from '@/lib/api';
import type { AuditLogQuery, AuditLogResponse, Role } from '@cay-gia-pha/shared';

// Nhãn tiếng Việt cho action + entityType (fallback: trả nguyên mã để không mất thông tin).
const actionLabel: Record<string, string> = {
  PERSON_CREATED: 'Thêm người',
  PERSON_UPDATED: 'Sửa hồ sơ người',
  PERSON_AVATAR_UPDATED: 'Đổi ảnh hồ sơ',
  RELATIONSHIP_CREATED: 'Thêm quan hệ',
  EVENT_CREATED: 'Tạo sự kiện',
  EVENT_UPDATED: 'Sửa sự kiện',
  INVITATION_CREATED: 'Mời thành viên',
  INVITATION_REVOKED: 'Thu hồi lời mời',
  MEMBER_ROLE_UPDATED: 'Đổi vai trò',
  CHANGE_REQUESTED: 'Gửi đề xuất',
  CHANGE_APPROVED: 'Duyệt đề xuất',
  CHANGE_REJECTED: 'Từ chối đề xuất',
};
const entityTypeLabel: Record<string, string> = {
  Person: 'Người',
  Relationship: 'Quan hệ',
  Event: 'Sự kiện',
  Invitation: 'Lời mời',
  ChangeRequest: 'Đề xuất',
  Membership: 'Thành viên',
};
const FILTERS = [
  '',
  'Person',
  'Relationship',
  'Event',
  'Invitation',
  'ChangeRequest',
  'Membership',
] as const;

function HistoryRow({ item }: { item: AuditLogResponse['items'][number] }) {
  const meta = item.metadata ?? {};
  const detail =
    typeof meta.fullName === 'string'
      ? meta.fullName
      : typeof meta.title === 'string'
        ? meta.title
        : typeof meta.email === 'string'
          ? meta.email
          : typeof meta.role === 'string'
            ? `vai trò ${meta.role}`
            : '';
  return (
    <div className="flex flex-wrap items-center gap-3 p-4">
      <div className="flex-1">
        <p className="text-sm font-semibold text-stone-900">
          {actionLabel[item.action] ?? item.action}
          {detail && <span className="font-normal text-stone-600"> · {detail}</span>}
        </p>
        <p className="mt-0.5 text-xs text-stone-500">
          Bởi {item.actor?.displayName ?? 'hệ thống'} ·{' '}
          {new Date(item.createdAt).toLocaleString('vi-VN')} · {item.entityId.slice(0, 10)}…
        </p>
      </div>
      <Badge className="bg-stone-100 text-stone-700">
        {entityTypeLabel[item.entityType] ?? item.entityType}
      </Badge>
    </div>
  );
}

function HistoryPageInner() {
  const router = useRouter();
  const { status } = useSession();
  const { families, familyId, setFamilyId, role } = useFamilies();
  const [data, setData] = useState<AuditLogResponse | null>(null);
  const [filter, setFilter] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const load = useCallback(
    (cursor?: string) => {
      if (!familyId) return;
      const query = new URLSearchParams();
      if (cursor) query.set('cursor', cursor);
      if (filter) query.set('entityType', filter);
      api<AuditLogResponse>(`/families/${familyId}/audit-log?${query.toString()}`)
        .then((rows) => {
          setData((prev) =>
            cursor
              ? { items: [...(prev?.items ?? []), ...rows.items], nextCursor: rows.nextCursor }
              : rows,
          );
          setError(null);
        })
        .catch((err) => {
          if (err instanceof ApiError && err.status === 403) {
            setError('Chỉ quản trị và biên tập mới xem được nhật ký.');
          } else setError(err instanceof ApiError ? err.message : 'Không tải được nhật ký.');
        });
    },
    [familyId, filter, router],
  );
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
  }, [status, router]);
  useEffect(() => {
    setData(null);
    load();
  }, [familyId, filter, load]);
  const canView = role === 'ADMIN' || (role as Role) === 'EDITOR';
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-6">
      <SiteNav />
      <PageHeader
        eyebrow="NHẬT KÝ"
        title="Lịch sử thay đổi"
        right={
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {families && families.length > 1 && (
              <Select
                value={familyId ?? ''}
                onChange={(e) => setFamilyId(e.target.value)}
                aria-label="Dòng họ"
              >
                {families.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </Select>
            )}
            <Select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label="Loại thay đổi"
            >
              <option value="">Tất cả loại</option>
              {FILTERS.slice(1).map((value) => (
                <option key={value} value={value}>
                  {entityTypeLabel[value]}
                </option>
              ))}
            </Select>
          </div>
        }
      />
      {error && <Notice className="mb-4">{error}</Notice>}
      {data === null ? (
        canView ? (
          <p className="text-stone-500">Đang tải…</p>
        ) : null
      ) : data.items.length === 0 ? (
        <EmptyState>Chưa có thay đổi nào được ghi nhận.</EmptyState>
      ) : (
        <>
          <div className="mb-8 divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
            {data.items.map((item) => (
              <HistoryRow key={item.id} item={item} />
            ))}
          </div>
          {data.nextCursor && (
            <div className="mb-16 text-center">
              <Button
                variant="outline"
                disabled={loadingMore}
                onClick={() => {
                  setLoadingMore(true);
                  load(data.nextCursor!);
                  setLoadingMore(false);
                }}
              >
                {loadingMore ? 'Đang tải…' : 'Xem thêm'}
              </Button>
            </div>
          )}
        </>
      )}
      <div className="pb-16" />
    </main>
  );
}

export default function HistoryPage() {
  return (
    <RoleGuard roles={['ADMIN', 'EDITOR']}>
      <HistoryPageInner />
    </RoleGuard>
  );
}
