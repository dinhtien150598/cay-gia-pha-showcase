'use client';
import { Combobox } from '@/components/ui/combobox';
import type { Person } from '@cay-gia-pha/shared';
const control =
  'rounded-lg border border-emerald-800/20 bg-white px-3 py-2 text-sm text-stone-800 outline-none focus:border-emerald-800';
export function TreeToolbar({
  families,
  familyId,
  onFamilyChange,
  persons,
  rootId,
  onRootChange,
  depth,
  onDepthChange,
}: {
  families: { id: string; name: string }[];
  familyId: string;
  onFamilyChange(id: string): void;
  persons: Person[];
  rootId: string | null;
  onRootChange(id: string): void;
  depth: number;
  onDepthChange(depth: number): void;
}) {
  const rootPerson = persons.find((p) => p.id === rootId);
  return (
    <div className="mb-4 space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        {families.length > 1 ? (
          <select
            className={control}
            value={familyId}
            onChange={(e) => onFamilyChange(e.target.value)}
            aria-label="Dòng họ"
          >
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        ) : (
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900">
            {families[0]?.name}
          </span>
        )}
        <label className="flex items-center gap-2 text-sm text-stone-600">
          Tìm người gốc:
          <Combobox
            className="w-64"
            items={persons.map((p) => ({
              id: p.id,
              label: p.fullName,
              hint: p.birthDate ? `sinh ${p.birthDate.slice(0, 4)}` : undefined,
            }))}
            onValueChange={onRootChange}
            placeholder="Tìm tên người gốc…"
            value={rootId}
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-stone-600">
          Số đời (từ gốc): <strong className="text-stone-800">{depth}</strong>
          <input
            className="accent-emerald-800"
            type="range"
            min={1}
            max={20}
            value={depth}
            onChange={(e) => onDepthChange(Number(e.target.value))}
            aria-label="Số thế hệ"
          />
        </label>
      </div>
      {rootPerson && (
        <p className="text-xs text-stone-500">
          🔖 Gốc: <strong className="text-stone-700">{rootPerson.fullName}</strong> — badge{' '}
          <span className="mx-0.5 rounded bg-emerald-800 px-1 text-[10px] font-bold text-white">
            Đời
          </span>{' '}
          tính từ người này. Tăng số đời để thấy thêm thế hệ con cháu.
        </p>
      )}
    </div>
  );
}
