'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/admin/role-guard';
import { SiteNav } from '@/components/site-nav';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { useFamilies } from '@/hooks/use-families';
import { useSession } from '@/hooks/use-session';
import { api } from '@/lib/api';
import type {
  AlbumsResponse,
  AuditLogResponse,
  ChangeRequest,
  MembersResponse,
} from '@cay-gia-pha/shared';

// Trang tổng quan khu vực quản trị — đường vào nhanh các mục quản lý + số liệu gợi ý.
const LINKS = [
  {
    href: '/admin/members',
    title: 'Thành viên & lời mời',
    text: 'Duyệt vai trò, mời qua email, thu hồi lời mời, backup dữ liệu.',
  },
  {
    href: '/admin/requests',
    title: 'Duyệt đề xuất',
    text: 'Xét duyệt thay đổi phả hệ do thành viên gửi.',
  },
  {
    href: '/admin/history',
    title: 'Nhật ký thay đổi',
    text: 'Toàn bộ thao tác trên dữ liệu dòng họ.',
  },
];
export default function AdminPage() {
  return (
    <RoleGuard roles={['ADMIN']}>
      <AdminDashboard />
    </RoleGuard>
  );
}
function AdminDashboard() {
  const { familyId, families, role } = useFamilies();
  const { user } = useSession();
  const [stats, setStats] = useState<{
    members: number;
    pending: number;
    albums: number;
    actions: number;
  } | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [newFamilyName, setNewFamilyName] = useState('');
  const [creatingFamily, setCreatingFamily] = useState(false);
  const familyName = families?.find((f) => f.id === familyId)?.name ?? '';
  useEffect(() => {
    if (familyName) setName(familyName);
  }, [familyName]);
  const reload = useCallback(() => {
    if (!familyId) return;
    (async () => {
      const [members, requests, albums, audit] = await Promise.all([
        api<MembersResponse>(`/families/${familyId}/members`).catch(() => []),
        api<ChangeRequest[]>(`/families/${familyId}/change-requests`).catch(() => []),
        api<AlbumsResponse>(`/families/${familyId}/albums`).catch(() => []),
        api<AuditLogResponse>(`/families/${familyId}/audit-log?take=100`).catch(() => ({
          items: [],
          nextCursor: null,
        })),
      ]);
      setStats({
        members: members.length,
        pending: requests.filter((r) => r.status === 'PENDING').length,
        albums: albums.length,
        actions: audit.items.length,
      });
    })();
  }, [familyId]);
  useEffect(reload, [reload]);
  const rename = async () => {
    if (!name.trim() || !familyId) return;
    setSaving(true);
    setNotice(null);
    try {
      await api(`/families/${familyId}`, {
        method: 'PATCH',
        body: { name: name.trim() },
      });
      setNotice('Đã lưu tên dòng họ.');
    } catch {
      setNotice('Không lưu được tên dòng họ.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6">
      <SiteNav />
      <PageHeader eyebrow="QUẢN TRỊ" title={`Xin chào, ${user?.displayName ?? ''}`} />
      <section className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {(
          [
            ['Thành viên', stats?.members],
            ['Đề xuất chờ duyệt', stats?.pending],
            ['Album ảnh', stats?.albums],
            ['Thao tác nhật ký', stats?.actions],
          ] as const
        ).map(([label, value]) => (
          <Card key={label} className="p-4 text-center">
            <strong className="block font-serif text-3xl text-emerald-900">{value ?? '…'}</strong>
            <span className="text-xs text-stone-600">{label}</span>
          </Card>
        ))}
      </section>
      {familyId && (
        <Card className="mb-6 space-y-3 p-5">
          <h2 className="font-serif text-xl">Cài đặt dòng họ</h2>
          <Field label="Tên dòng họ">
            <input
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800"
              onChange={(e) => setName(e.target.value)}
              value={name}
            />
          </Field>
          <Button disabled={saving || !name.trim()} onClick={rename}>
            {saving ? 'Đang lưu…' : 'Lưu tên dòng họ'}
          </Button>
        </Card>
      )}
      <Card className="mb-6 space-y-3 p-5">
        <h2 className="font-serif text-xl">＋ Tạo dòng họ mới</h2>
        <p className="text-sm text-stone-600">
          Bạn sẽ trở thành Quản trị của dòng họ mới và có thể mời thành viên.
        </p>
        <Field label="Tên dòng họ mới">
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800"
            onChange={(e) => setNewFamilyName(e.target.value)}
            placeholder="VD: Họ Trần làng Văn Giang"
            value={newFamilyName}
          />
        </Field>
        <Button
          disabled={!newFamilyName.trim() || creatingFamily}
          onClick={async () => {
            setCreatingFamily(true);
            setNotice(null);
            try {
              await api('/families', {
                method: 'POST',
                body: { name: newFamilyName.trim() },
              });
              setNewFamilyName('');
              setNotice('Đã tạo dòng họ mới! Chọn ở thanh chọn dòng họ phía trên.');
              // Retry dùng families — đang có sẵn trong useFamilies retryTick
              window.location.reload();
            } catch {
              setNotice('Không tạo được dòng họ mới.');
            } finally {
              setCreatingFamily(false);
            }
          }}
        >
          {creatingFamily ? 'Đang tạo…' : 'Tạo dòng họ'}
        </Button>
      </Card>
      <div className="space-y-3 pb-16">
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href}>
            <Card className="flex items-center justify-between p-5 transition hover:-translate-y-0.5 hover:border-emerald-800/30">
              <div>
                <h2 className="font-serif text-xl">{link.title}</h2>
                <p className="mt-0.5 text-sm text-stone-600">{link.text}</p>
              </div>
              <span className="text-emerald-900">→</span>
            </Card>
          </Link>
        ))}
      </div>
    </main>
  );
}
