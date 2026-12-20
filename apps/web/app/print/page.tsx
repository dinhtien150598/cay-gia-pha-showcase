'use client';
import { Printer } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useSession } from '@/hooks/use-session';
import { api, ApiError, clearSession } from '@/lib/api';
import { personYears } from '@/lib/person';
import type { Person, Relationship, SubtreeResponse } from '@cay-gia-pha/shared';

// Gia phả bản in: văn bản theo từng đời, in được trực tiếp từ trình duyệt (Ctrl+P).
// Nguồn: subtree từ người sinh sớm nhất (độ sâu 20) — nhánh rời rạc chưa bao gồm.
type Row = { person: Person; generation: number };

export default function PrintPage() {
  const router = useRouter();
  const { status } = useSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [familyName, setFamilyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
  }, [status, router]);
  useEffect(() => {
    if (status !== 'authenticated') return;
    (async () => {
      try {
        const families = await api<{ id: string; name: string }[]>('/families');
        const family = families[0];
        if (!family) return;
        setFamilyName(family.name);
        const persons = await api<Person[]>(`/families/${family.id}/persons`);
        const oldest = [...persons].sort((a, b) =>
          (a.birthDate ?? '9999').localeCompare(b.birthDate ?? '9999'),
        )[0];
        if (!oldest) return;
        const subtree = await api<SubtreeResponse>(`/persons/${oldest.id}/subtree?depth=20`);
        // Số đời: BFS theo cạnh PARENT_CHILD (cha → con +1) từ gốc.
        const childrenMap = new Map<string, string[]>();
        for (const r of subtree.relationships.filter(
          (rel: Relationship) => rel.type === 'PARENT_CHILD',
        ))
          childrenMap.set(r.fromPersonId, [
            ...(childrenMap.get(r.fromPersonId) ?? []),
            r.toPersonId,
          ]);
        const byId = new Map(subtree.persons.map((p) => [p.id, p]));
        const levels = new Map<string, number>([[subtree.rootId, 1]]);
        const queue = [subtree.rootId];
        while (queue.length) {
          const current = queue.shift()!;
          for (const child of childrenMap.get(current) ?? []) {
            levels.set(child, (levels.get(current) ?? 1) + 1);
            queue.push(child);
          }
        }
        const collected: Row[] = subtree.persons
          .map((person) => ({ person, generation: levels.get(person.id) ?? 0 }))
          .sort(
            (a, b) =>
              a.generation - b.generation ||
              (a.person.birthDate ?? '').localeCompare(b.person.birthDate ?? ''),
          );
        setRows(collected);
        void byId;
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Không tải được gia phả.');
      }
    })();
  }, [status, router]);
  const generations = useMemo(() => {
    const grouped = new Map<number, Row[]>();
    for (const row of rows ?? [])
      grouped.set(row.generation, [...(grouped.get(row.generation) ?? []), row]);
    return [...grouped.entries()].sort((a, b) => a[0] - b[0]);
  }, [rows]);
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-6 print:max-w-none">
      <div className="flex items-center justify-between py-6 print:hidden">
        <Link className="font-semibold text-emerald-900" href="/tree">
          ← Về cây gia phả
        </Link>
        <button
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900"
          onClick={() => window.print()}
          type="button"
        >
          <Printer size={15} /> In / lưu PDF
        </button>
      </div>
      <header className="py-6 text-center">
        <h1 className="font-serif text-3xl text-emerald-950 print:text-black">
          Gia phả {familyName}
        </h1>
        <p className="mt-1 text-sm text-stone-500 print:text-black">
          Sắp theo đời từ người sinh sớm nhất · in ngày {new Date().toLocaleDateString('vi-VN')}
        </p>
      </header>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {rows === null ? (
        <p className="text-stone-500">Đang tải…</p>
      ) : (
        <div className="space-y-6 pb-16 print:text-black">
          {generations.map(([generation, entries]) => (
            <section key={generation}>
              <h2 className="border-b border-stone-300 pb-1 font-serif text-lg print:border-black">
                Đời {generation}
              </h2>
              <ul className="mt-2 space-y-1">
                {entries.map(({ person }) => (
                  <li key={person.id} className="text-sm">
                    <strong>{person.fullName}</strong>
                    <span className="text-stone-600 print:text-black">
                      {' '}
                      — {personYears(person)}
                    </span>
                    {person.hometown && (
                      <span className="text-stone-500 print:text-black"> · {person.hometown}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
