'use client';
import { CalendarDays, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { useFamilies } from '@/hooks/use-families';
import { useSession } from '@/hooks/use-session';
import { api } from '@/lib/api';
import type { CalendarResponse, Occurrence } from '@cay-gia-pha/shared';

const kindStyle: Record<Occurrence['kind'], string> = {
  EVENT: 'bg-emerald-100 text-emerald-900',
  BIRTHDAY: 'bg-amber-100 text-amber-900',
  DEATH_ANNIVERSARY: 'bg-stone-200 text-stone-600',
};
const kindIcon: Record<Occurrence['kind'], string> = {
  EVENT: '📅',
  BIRTHDAY: '🎂',
  DEATH_ANNIVERSARY: '🕯️',
};

function vnDay(iso: string) {
  const d = new Date(new Date(iso).getTime() + 7 * 3600_000);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function UpcomingEventsWidget() {
  const { status } = useSession();
  const { familyId } = useFamilies();
  const [occurrences, setOccurrences] = useState<Occurrence[] | null>(null);

  useEffect(() => {
    if (status !== 'authenticated' || !familyId) return;
    api<CalendarResponse>(`/families/${familyId}/events/calendar?days=14`)
      .then((d) => setOccurrences(d.occurrences.slice(0, 5)))
      .catch(() => setOccurrences([]));
  }, [status, familyId]);

  if (status !== 'authenticated' || occurrences === null) return null;
  if (occurrences.length === 0) return null;

  return (
    <Card className="mb-6 p-5">
      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="size-4 text-amber-600" />
        <h2 className="font-serif text-lg">Sắp tới trong 2 tuần</h2>
        <Link
          className="ml-auto text-xs font-semibold text-emerald-900 hover:underline"
          href="/calendar"
        >
          Xem tất cả →
        </Link>
      </div>
      <div className="space-y-2">
        {occurrences.map((o) => (
          <Link
            className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition hover:bg-stone-50"
            href="/calendar"
            key={o.key}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-center text-xs font-bold leading-tight text-stone-700">
              {vnDay(o.date)}
            </span>
            <span className="flex-1 truncate text-sm font-medium text-stone-800">{o.title}</span>
            {o.lunarLabel && (
              <span className="hidden rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600 sm:inline">
                {o.lunarLabel}
              </span>
            )}
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${kindStyle[o.kind]}`}
            >
              {kindIcon[o.kind]}
            </span>
          </Link>
        ))}
      </div>
      <p className="mt-2 text-xs text-stone-400">
        <CalendarDays className="mr-1 inline" size={12} />
        Xem đầy đủ ở trang Lịch dòng họ
      </p>
    </Card>
  );
}
