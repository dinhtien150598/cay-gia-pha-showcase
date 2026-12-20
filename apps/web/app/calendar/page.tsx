'use client';
import { CalendarDays } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { SiteNav } from '@/components/site-nav';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { useFamilies } from '@/hooks/use-families';
import { useSession } from '@/hooks/use-session';
import { api, ApiError, clearSession } from '@/lib/api';
import type { CalendarResponse, FamilyWithRole, Occurrence, RsvpStatus } from '@cay-gia-pha/shared';

// Ngày/tháng theo giờ VN — cắt chuỗi ISO qua getUTC* (bẫy trôi ngày đã ghi CLAUDE.md).
function vnParts(iso: string) {
  const shifted = new Date(new Date(iso).getTime() + 7 * 3600_000);
  return {
    day: shifted.getUTCDate(),
    month: shifted.getUTCMonth() + 1,
    year: shifted.getUTCFullYear(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
  };
}
const MONTHS = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12',
];
const kindNote: Record<Occurrence['kind'], string> = {
  EVENT: '',
  BIRTHDAY: 'từ hồ sơ',
  DEATH_ANNIVERSARY: 'từ hồ sơ',
};
const rsvpLabel: Record<RsvpStatus, string> = {
  GOING: 'Tham gia',
  DECLINED: 'Từ chối',
  MAYBE: 'Có thể',
};

function EventRow({
  occurrence,
  myRsvp,
  onRsvp,
}: {
  occurrence: Occurrence;
  myRsvp?: RsvpStatus;
  onRsvp(eventId: string, status: RsvpStatus): void;
}) {
  const p = vnParts(occurrence.date);
  const time = p.hours || p.minutes ? `${p.hours}:${String(p.minutes).padStart(2, '0')}` : null;
  return (
    <Card className="flex gap-5 p-5">
      <div className="w-14 border-r border-stone-200 text-center">
        <strong className="block text-2xl text-emerald-900">{p.day}</strong>
        <span className="text-xs text-stone-500">Thg {p.month}</span>
      </div>
      <div className="flex-1">
        <h2 className="font-serif text-xl">
          {occurrence.title}
          {occurrence.kind !== 'EVENT' && (
            <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-normal text-stone-600">
              {kindNote[occurrence.kind]}
            </span>
          )}
        </h2>
        <p className="mt-1 flex items-center gap-1 text-sm text-stone-600">
          <CalendarDays size={14} />
          {time ? `${time} · ` : ''}
          {occurrence.lunarLabel ?? 'Dương lịch'}
        </p>
      </div>
      {occurrence.eventId ? (
        <div className="self-center">
          {myRsvp === 'GOING' ? (
            <span className="rounded-full bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-900">
              ✓ Đã nhận
            </span>
          ) : (
            <div className="flex gap-2">
              {(Object.keys(rsvpLabel) as RsvpStatus[]).map((value) => (
                <Button
                  key={value}
                  variant={value === 'GOING' ? 'default' : 'outline'}
                  className="px-3 py-2 text-xs"
                  onClick={() => onRsvp(occurrence.eventId!, value)}
                >
                  {rsvpLabel[value]}
                </Button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <span className="self-center text-xs text-stone-400">Không cần RSVP</span>
      )}
    </Card>
  );
}

export default function CalendarPage() {
  const router = useRouter();
  const { status } = useSession();
  const { families, familyId, setFamilyId } = useFamilies();
  const [data, setData] = useState<CalendarResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(
    (id: string) => {
      api<CalendarResponse>(`/families/${id}/events/calendar?days=90`)
        .then((rows) => {
          setData(rows);
          setError(null);
        })
        .catch((err) => {
          setError(err instanceof ApiError ? err.message : 'Không tải được lịch.');
        });
    },
    [router],
  );
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
  }, [status, router]);
  useEffect(() => {
    if (familyId) load(familyId);
  }, [familyId, load]);
  const rsvp = (eventId: string, value: RsvpStatus) => {
    if (!familyId) return;
    api(`/families/${familyId}/events/${eventId}/rsvp`, { method: 'POST', body: { status: value } })
      .then(() => load(familyId))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Không gửi được RSVP.'));
  };
  // Group theo tháng (ngày VN).
  const groups = new Map<string, Occurrence[]>();
  for (const occurrence of data?.occurrences ?? []) {
    const p = vnParts(occurrence.date);
    const label = `${MONTHS[p.month - 1]} ${p.year}`;
    groups.set(label, [...(groups.get(label) ?? []), occurrence]);
  }
  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6">
      <SiteNav />
      <section className="py-8">
        <p className="text-xs font-bold tracking-[0.2em] text-emerald-800">LỊCH ÂM &amp; DƯƠNG</p>
        <h1 className="mt-2 font-serif text-4xl text-emerald-950">Sự kiện sắp tới</h1>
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
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {data === null ? (
        <p className="text-stone-500">Đang tải…</p>
      ) : groups.size === 0 ? (
        <Card className="mb-16 p-10 text-center text-stone-600">
          90 ngày tới chưa có sự kiện nào. Quản trị có thể thêm sự kiện, hoặc dữ liệu sẽ tự động
          hiện sinh nhật/giỗ từ hồ sơ người.
        </Card>
      ) : (
        <div className="space-y-8 pb-16">
          {[...groups.entries()].map(([label, rows]) => (
            <section key={label}>
              <h2 className="mb-3 text-sm font-bold tracking-[0.15em] text-stone-500">
                {label.toUpperCase()}
              </h2>
              <div className="space-y-3">
                {rows.map((occurrence) => (
                  <EventRow
                    key={occurrence.key}
                    occurrence={occurrence}
                    myRsvp={occurrence.eventId ? data.myRsvp[occurrence.eventId] : undefined}
                    onRsvp={rsvp}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      <p className="pb-10 text-xs text-stone-500">
        Ngày giỗ theo âm lịch Việt Nam được tự quy đổi sang dương lịch mỗi năm.
      </p>
    </main>
  );
}
