'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/admin/role-guard';
import { SiteNav } from '@/components/site-nav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { useFamilies } from '@/hooks/use-families';
import { useSession } from '@/hooks/use-session';
import { api, apiDownload, apiUpload, ApiError, type SessionUser } from '@/lib/api';
import type { ImportReport, Invitation, MembersResponse, Role } from '@cay-gia-pha/shared';

type Member = MembersResponse[number];
const roleLabel: Record<Role, string> = {
  ADMIN: 'Quản trị',
  EDITOR: 'Biên tập',
  MEMBER: 'Thành viên',
};
const roleBadge: Record<Role, string> = {
  ADMIN: 'bg-emerald-100 text-emerald-900',
  EDITOR: 'bg-sky-100 text-sky-900',
  MEMBER: 'bg-stone-100 text-stone-700',
};
const statusLabel = {
  PENDING: 'Chờ nhận',
  ACCEPTED: 'Đã nhận',
  REVOKED: 'Đã thu hồi',
  EXPIRED: 'Hết hạn',
} as const;
const statusBadge = {
  PENDING: 'bg-amber-100 text-amber-900',
  ACCEPTED: 'bg-emerald-100 text-emerald-900',
  REVOKED: 'bg-stone-200 text-stone-600',
  EXPIRED: 'bg-stone-200 text-stone-600',
} as const;
const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800';

function MembersPageInner() {
  const router = useRouter();
  const { status, user } = useSession();
  const { families, familyId, setFamilyId, role } = useFamilies();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [invitations, setInvitations] = useState<Invitation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('MEMBER');
  const [importReport, setImportReport] = useState<ImportReport | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const isAdmin = role === 'ADMIN';

  const load = useCallback((id: string) => {
    api<Member[]>(`/families/${id}/members`)
      .then(setMembers)
      .catch(() => undefined);
    api<Invitation[]>(`/families/${id}/invitations`)
      .then(setInvitations)
      .catch(() => setInvitations(null)); // MEMBER không xem được → ẩn hẳn
  }, []);
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
  }, [status, router]);
  useEffect(() => {
    if (familyId) load(familyId);
  }, [familyId, load]);
  const handle = async (promise: Promise<unknown>, message: string) => {
    setError(null);
    setNotice(null);
    try {
      await promise;
      setNotice(message);
      if (familyId) load(familyId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Lỗi không xác định.');
    }
  };
  const invite = (event: React.FormEvent) => {
    event.preventDefault();
    handle(
      api(`/families/${familyId}/invitations`, {
        method: 'POST',
        body: { email: inviteEmail, role: inviteRole },
      }),
      `Đã gửi lời mời tới ${inviteEmail}.`,
    ).then(() => setInviteEmail(''));
  };
  const pendingInvitations = invitations?.filter((i) => i.status === 'PENDING') ?? [];
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6">
      <SiteNav />
      <section className="py-8">
        <p className="text-xs font-bold tracking-[0.2em] text-emerald-800">THÀNH VIÊN</p>
        <h1 className="mt-2 font-serif text-4xl text-emerald-950">Dòng họ & phân quyền</h1>
        {families && families.length > 1 && (
          <select
            className="mt-4 rounded-lg border border-emerald-800/20 bg-white px-3 py-2 text-sm"
            value={familyId ?? ''}
            onChange={(e) => setFamilyId(e.target.value)}
            aria-label="Dòng họ"
          >
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        )}
      </section>
      {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {notice && (
        <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{notice}</p>
      )}
      <Card className="mb-6 divide-y divide-stone-100">
        {members === null ? (
          <p className="p-5 text-stone-500">Đang tải…</p>
        ) : (
          members.map((member) => (
            <div key={member.id} className="flex flex-wrap items-center gap-3 p-5">
              <div className="flex-1">
                <p className="font-semibold text-stone-900">
                  {member.user.displayName}
                  {user && member.user.id === (user as SessionUser).id && (
                    <span className="ml-2 text-xs text-stone-500">(bạn)</span>
                  )}
                </p>
                <p className="text-sm text-stone-600">{member.user.email}</p>
              </div>
              {isAdmin && (!user || member.user.id !== (user as SessionUser).id) ? (
                <Select
                  value={member.role}
                  onChange={(e) =>
                    handle(
                      api(`/families/${familyId}/members/${member.id}`, {
                        method: 'PATCH',
                        body: { role: e.target.value },
                      }),
                      `Đã đổi vai trò của ${member.user.displayName}.`,
                    )
                  }
                  aria-label="Vai trò"
                >
                  {(Object.keys(roleLabel) as Role[]).map((value) => (
                    <option key={value} value={value}>
                      {roleLabel[value]}
                    </option>
                  ))}
                </Select>
              ) : (
                <Badge className={roleBadge[member.role]}>{roleLabel[member.role]}</Badge>
              )}
            </div>
          ))
        )}
      </Card>
      {isAdmin && (
        <>
          <Card className="mb-6 flex flex-wrap items-center gap-4 p-5">
            <div className="flex-1">
              <h2 className="font-serif text-xl">Dữ liệu dòng họ</h2>
              <p className="mt-1 text-sm text-stone-600">
                Tải toàn bộ người/quan hệ/sự kiện ra file JSON để lưu trữ.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  apiDownload(`/families/${familyId}/export`).catch((err) => {
                    setError(err instanceof Error ? err.message : 'Không tải được bản backup.');
                  })
                }
              >
                ⬇ Backup (.json)
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  apiDownload(`/families/${familyId}/export/gedcom`).catch((err) => {
                    setError(err instanceof Error ? err.message : 'Không tải được GEDCOM.');
                  })
                }
              >
                ⬇ GEDCOM (.ged)
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  apiDownload(`/families/${familyId}/export/calendar.ics`).catch((err) => {
                    setError(err instanceof Error ? err.message : 'Không tải được lịch.');
                  })
                }
              >
                ⬇ Lịch (.ics)
              </Button>
              <Link
                className="inline-flex items-center rounded-lg border border-emerald-800/20 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-950 hover:bg-emerald-50"
                href="/print"
              >
                🖨 In gia phả
              </Link>
            </div>
          </Card>
          <Card className="mb-6 flex flex-wrap items-start gap-4 p-5">
            <div className="flex-1">
              <h2 className="font-serif text-xl">Nhập người từ CSV</h2>
              <p className="mt-1 text-sm text-stone-600">
                Header dòng đầu phải có <code className="rounded bg-stone-100 px-1">fullName</code>;
                cột tùy chọn: gender, birthDate, deathDate, isLiving, hometown, biography. Người
                trùng (cùng tên + ngày sinh) sẽ bỏ qua.
              </p>
              {importReport && (
                <div className="mt-2 text-sm">
                  <p className="text-emerald-900">
                    Đã nhập {importReport.created}/{importReport.totalRows} người.
                  </p>
                  {importReport.skipped.map((row) => (
                    <p key={row.line} className="text-red-700">
                      Dòng {row.line}: {row.reason}
                    </p>
                  ))}
                </div>
              )}
            </div>
            <label className="self-center">
              <input
                accept=".csv,text/csv"
                className="hidden"
                disabled={importBusy}
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file || !familyId) return;
                  setImportBusy(true);
                  setError(null);
                  try {
                    setImportReport(
                      await apiUpload<ImportReport>(`/families/${familyId}/import/persons`, file),
                    );
                    load(familyId);
                  } catch (err) {
                    setError(err instanceof ApiError ? err.message : 'Không nhập được file.');
                  } finally {
                    setImportBusy(false);
                    event.target.value = '';
                  }
                }}
                type="file"
              />
              <Button
                disabled={importBusy}
                variant="outline"
                onClick={(e) =>
                  (e.currentTarget.previousElementSibling as HTMLInputElement)?.click()
                }
                type="button"
              >
                {importBusy ? 'Đang nhập…' : '⬆ Chọn file CSV'}
              </Button>
            </label>
          </Card>
          <Card className="mb-6 p-5">
            <h2 className="font-serif text-xl">Mời thành viên mới</h2>
            <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={invite}>
              <label className="min-w-56 flex-1">
                <span className="text-sm font-semibold text-stone-700">Email</span>
                <input
                  type="email"
                  required
                  className={inputClass}
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="than-vien@email.com"
                />
              </label>
              <label className="w-40">
                <span className="text-sm font-semibold text-stone-700">Vai trò</span>
                <select
                  className={inputClass}
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as Role)}
                >
                  {(Object.keys(roleLabel) as Role[]).map((value) => (
                    <option key={value} value={value}>
                      {roleLabel[value]}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit">Gửi lời mời</Button>
            </form>
            <p className="mt-2 text-xs text-stone-500">
              Email chứa đường dẫn tham gia (hạn 7 ngày) — ở môi trường dev xem tại Mailpit :8025.
            </p>
          </Card>
          {pendingInvitations.length > 0 && (
            <Card className="mb-16 divide-y divide-stone-100">
              <h2 className="p-5 pb-0 font-serif text-xl">Lời mời đang chờ</h2>
              {pendingInvitations.map((invitation) => (
                <div key={invitation.id} className="flex flex-wrap items-center gap-3 p-5">
                  <div className="flex-1">
                    <p className="font-semibold text-stone-900">{invitation.email}</p>
                    <p className="text-sm text-stone-600">
                      Vai trò {roleLabel[invitation.role].toLowerCase()} · mời bởi{' '}
                      {invitation.invitedBy.displayName}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge[invitation.status]}`}
                  >
                    {statusLabel[invitation.status]}
                  </span>
                  <Button
                    variant="outline"
                    className="px-3 py-2 text-xs"
                    onClick={() =>
                      handle(
                        api(`/families/${familyId}/invitations/${invitation.id}/revoke`, {
                          method: 'POST',
                        }),
                        `Đã thu hồi lời mời cho ${invitation.email}.`,
                      )
                    }
                  >
                    Thu hồi
                  </Button>
                </div>
              ))}
            </Card>
          )}
        </>
      )}
      <div className="pb-16" />
    </main>
  );
}

export default function MembersPage() {
  return (
    <RoleGuard roles={['ADMIN']}>
      <MembersPageInner />
    </RoleGuard>
  );
}
