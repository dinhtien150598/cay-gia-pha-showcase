'use client';
import { useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { normalizeForSearch } from '@/lib/person';

// Combobox chọn từ danh sách có tìm kiếm (bỏ dấu tiếng Việt) — dùng cho chọn người gốc
// và tái sử dụng được cho các danh sách dài khác. Danh sách hiện tối đa 12 mục khớp.
export function Combobox({
  items,
  value,
  onValueChange,
  placeholder = 'Tìm kiếm…',
  className,
}: {
  items: { id: string; label: string; hint?: string }[];
  value: string | null;
  onValueChange(id: string): void;
  placeholder?: string;
  className?: string;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const selected = items.find((item) => item.id === value);
  const filtered = useMemo(() => {
    if (!query.trim()) return items.slice(0, 12);
    const needle = normalizeForSearch(query);
    return items.filter((item) => normalizeForSearch(item.label).includes(needle)).slice(0, 12);
  }, [items, query]);
  return (
    <div className={cn('relative', className)}>
      <input
        className="w-full rounded-lg border border-emerald-800/20 bg-white px-3 py-2 text-sm text-stone-800 outline-none focus:border-emerald-800"
        onBlur={() => {
          clearTimeout(blurTimer.current);
          blurTimer.current = setTimeout(() => setOpen(false), 150);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setQuery('');
          setOpen(true);
        }}
        placeholder={selected ? selected.label : placeholder}
        value={open ? query : ''}
      />
      {!open && (
        <span className="pointer-events-none absolute right-3 top-2 text-xs text-stone-400">
          {selected ? '▾ đổi' : ''}
        </span>
      )}
      {open && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full min-w-56 overflow-y-auto rounded-lg border border-stone-200 bg-white py-1 shadow-lg">
          {filtered.length === 0 && (
            <li className="px-3 py-2 text-sm text-stone-500">Không có ai khớp.</li>
          )}
          {filtered.map((item) => (
            <li key={item.id}>
              <button
                className={cn(
                  'flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-emerald-50',
                  item.id === value && 'bg-emerald-50 font-semibold text-emerald-900',
                )}
                onClick={() => {
                  onValueChange(item.id);
                  setOpen(false);
                  setQuery('');
                }}
                onMouseDown={(e) => e.preventDefault()}
                type="button"
              >
                <span className="truncate">{item.label}</span>
                {item.hint && <span className="shrink-0 text-xs text-stone-500">{item.hint}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
