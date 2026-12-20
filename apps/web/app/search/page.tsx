'use client';
import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { SiteNav } from '@/components/site-nav';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { useFamilies } from '@/hooks/use-families';
import { useSession } from '@/hooks/use-session';
import { api } from '@/lib/api';
import { personYears } from '@/lib/person';
import type { Person } from '@cay-gia-pha/shared';

export default function SearchPage() {
  const router = useRouter();
  const { status } = useSession();
  const { families, familyId, setFamilyId } = useFamilies();
  const [results, setResults] = useState<Person[] | null>(null);
  const [query, setQuery] = useState('');
  const [living, setLiving] = useState<'all' | 'true' | 'false'>('all');
  const [hasAvatar, setHasAvatar] = useState(false);
  const [hasBiography, setHasBiography] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doSearch = useCallback(async () => {
    if (!familyId) return;
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (living !== 'all') params.set('living', living);
    if (hasAvatar) params.set('hasAvatar', 'true');
    if (hasBiography) params.set('hasBiography', 'true');
    try {
      const rows = await api<Person[]>(`/families/${familyId}/persons/search?${params.toString()}`);
      setResults(rows);
      setError(null);
    } catch {
      setError('Không tải được kết quả tìm kiếm.');
    }
  }, [familyId, query, living, hasAvatar, hasBiography]);

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
  }, [status, router]);

  useEffect(() => {
    const timer = setTimeout(() => void doSearch(), query ? 300 : 0);
    return () => clearTimeout(timer);
  }, [query, living, hasAvatar, hasBiography, doSearch]);

  const toggle = (setter: (v: boolean) => void, current: boolean) => () => setter(!current);

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-6">
      <SiteNav />
      <PageHeader eyebrow="TÌM KIẾM" title="Tìm người trong dòng họ" />
      {families && families.length > 1 && (
        <div className="mb-3">
          <select
            className="rounded-lg border border-emerald-800/20 bg-white px-3 py-2 text-sm"
            onChange={(e) => setFamilyId(e.target.value)}
            value={familyId ?? ''}
          >
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
        <input
          className="w-full rounded-xl border border-stone-300 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-emerald-800"
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo tên hoặc quê quán (bỏ dấu vẫn ra)…"
          type="text"
        />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {(
          [
            [living === 'true', () => setLiving(living === 'true' ? 'all' : 'true'), 'Còn sống'],
            [living === 'false', () => setLiving(living === 'false' ? 'all' : 'false'), 'Đã mất'],
            [hasAvatar, () => setHasAvatar(!hasAvatar), 'Có ảnh'],
            [hasBiography, () => setHasBiography(!hasBiography), 'Có tiểu sử'],
          ] as const
        ).map(([active, onClick, label]) => (
          <button
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${active ? 'bg-emerald-800 text-white' : 'border border-stone-300 text-stone-600 hover:border-emerald-800/30'}`}
            key={label}
            onClick={onClick}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {error && <Notice className="mb-3">{error}</Notice>}
      {results === null ? (
        <p className="text-stone-500">Đang tải…</p>
      ) : results.length === 0 ? (
        <EmptyState>Không tìm thấy ai khớp. Thử từ khoá khác hoặc bỏ bớt bộ lọc.</EmptyState>
      ) : (
        <div className="space-y-2 pb-16">
          <p className="mb-2 text-xs text-stone-500">
            Tìm thấy {results.length} người — bấm để mở trên cây gia phả
          </p>
          {results.map((person) => (
            <button
              className="flex w-full items-center gap-4 rounded-xl border border-stone-200 bg-white p-4 text-left transition hover:border-emerald-800/30 hover:shadow-sm"
              key={person.id}
              onClick={() => router.push(`/tree?focus=${person.id}`)}
              type="button"
            >
              {person.avatarUrl ? (
                <img
                  alt={person.fullName}
                  className="size-12 rounded-full object-cover"
                  src={person.avatarUrl}
                />
              ) : (
                <span className="flex size-12 items-center justify-center rounded-full bg-emerald-100 font-serif text-lg text-emerald-800">
                  {person.fullName.charAt(0)}
                </span>
              )}
              <div className="flex-1">
                <p className="font-semibold text-stone-900">{person.fullName}</p>
                <p className="text-sm text-stone-600">
                  {personYears(person)}
                  {person.hometown && ` · ${person.hometown}`}
                </p>
              </div>
              {!person.isLiving && (
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
                  Đã mất
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </main>
  );
}
