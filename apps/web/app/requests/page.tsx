'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { PayloadDetails } from '@/components/requests/payload-details';
import { SiteNav } from '@/components/site-nav';
import { Badge } from '@/components/ui/badge';
import { Field } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { useFamilies } from '@/hooks/use-families';
import { useSession } from '@/hooks/use-session';
import { api, ApiError, clearSession } from '@/lib/api';
import type { ChangeRequest, ChangeRequestStatus, Role } from '@cay-gia-pha/shared';

const statusBadge: Record<ChangeRequestStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-900',
  APPROVED: 'bg-emerald-100 text-emerald-900',
  REJECTED: 'bg-red-100 text-red-900',
};
const statusLabel: Record<ChangeRequestStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
};
const typeLabel: Record<ChangeRequest['type'], string> = {
  PERSON_CREATE: 'Thêm người',
  PERSON_UPDATE: 'Sửa hồ sơ',
  RELATIONSHIP_CREATE: 'Thêm quan hệ',
};
function payloadSummary(request: ChangeRequest): string {
  const p = request.payload;
  const name =
    typeof p.fullName === 'string'
      ? p.fullName
      : typeof p.personId === 'string'
        ? p.personId
        : `${p.fromPersonId} → ${p.toPersonId}`;
  const relation = typeof p.relationTo === 'string' ? ` (quan hệ với ${p.relationTo})` : '';
  return `${name}${relation}`;
}
function RequestCard({
  request,
  role,
  familyId,
  onReviewed,
}: {
  request: ChangeRequest;
  role: Role;
  familyId: string;
  onReviewed(): void;
}) {
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [note, setNote] = useState('');
  const review = async (approve: boolean) => {
    setBusy(true);
    try {
      await api(`/families/${familyId}/change-requests/${request.id}/review`, {
        method: 'POST',
        body: { approve, note: note.trim() || undefined },
      });
      onReviewed();
    } catch {
      /* hiển thị qua danh sách tải lại */
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="flex flex-wrap items-center gap-4 p-5">
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <h2 className="font-serif text-xl text-stone-900">
            {typeLabel[request.type]}: {payloadSummary(request)}
          </h2>
          <Badge className={statusBadge[request.status]}>{statusLabel[request.status]}</Badge>
        </div>
        <p className="mt-1 text-sm text-stone-600">
          Đề xuất bởi {request.requestedBy.displayName} ·{' '}
          {new Date(request.createdAt).toLocaleString('vi-VN')}
          {request.status === 'PENDING' && (
            <>
              {' · '}
              <button
                className="font-medium text-emerald-900 hover:underline"
                onClick={() => setExpanded(!expanded)}
                type="button"
              >
                {expanded ? 'Ẩn chi tiết' : 'Xem chi tiết'}
              </button>
            </>
          )}
        </p>
        {expanded && <PayloadDetails payload={request.payload} />}
        {request.reviewNote && (
          <p className="mt-1 text-sm text-stone-500">Ghi chú: {request.reviewNote}</p>
        )}
      </div>
      {role === 'ADMIN' && request.status === 'PENDING' && (
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-end gap-2">
            <div className="w-44">
              <Field label="Ghi chú (tùy chọn)">
                <input
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800"
                  onChange={(e) => setNote(e.target.value)}
                  value={note}
                />
              </Field>
            </div>
            <Button disabled={busy} onClick={() => review(true)}>
              Duyệt
            </Button>
            <Button disabled={busy} variant="outline" onClick={() => review(false)}>
              Từ chối
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
export default function RequestsPage() {
  const router = useRouter();
  const { status } = useSession();
  const { families, familyId, setFamilyId, role } = useFamilies();
  const [requests, setRequests] = useState<ChangeRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    if (!familyId) return;
    api<ChangeRequest[]>(`/families/${familyId}/change-requests`)
      .then(setRequests)
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Không tải được đề xuất.');
      });
  }, [familyId]);
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
  }, [status, router]);
  useEffect(reload, [reload]);
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6">
      <SiteNav />
      <PageHeader
        eyebrow="ĐỀ XUẤT THAY ĐỔI"
        title={role === 'ADMIN' ? 'Duyệt thay đổi dữ liệu' : 'Đề xuất của bạn'}
        right={
          families && families.length > 1 ? (
            <Select
              className="mt-4"
              value={familyId ?? ''}
              onChange={(e) => {
                setFamilyId(e.target.value);
                setRequests(null);
              }}
              aria-label="Dòng họ"
            >
              {families.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </Select>
          ) : undefined
        }
      />
      {error && <Notice>{error}</Notice>}
      {requests === null ? (
        <p className="text-stone-500">Đang tải…</p>
      ) : requests.length === 0 ? (
        <EmptyState>
          Chưa có đề xuất nào. Mở trang{' '}
          <a className="font-semibold text-emerald-900 underline" href="/tree">
            Cây gia phả
          </a>{' '}
          để thêm người hoặc đề xuất thay đổi.
        </EmptyState>
      ) : (
        <div className="space-y-3 pb-16">
          {requests.map((r) => (
            <RequestCard
              key={r.id}
              request={r}
              role={role}
              familyId={familyId!}
              onReviewed={reload}
            />
          ))}
        </div>
      )}
    </main>
  );
}
