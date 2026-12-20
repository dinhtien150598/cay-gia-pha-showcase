'use client';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { UserRound } from 'lucide-react';
import { personYears } from '@/lib/person';
import type { Person } from '@cay-gia-pha/shared';
import type { FamilyUnitNode } from '@/lib/tree-layout';

function PersonCard({
  person,
  selected,
  bornFromAbove,
  onSelect,
}: {
  person: Person;
  selected: boolean;
  bornFromAbove: boolean;
  onSelect: (id: string) => void;
}) {
  const deceased = !person.isLiving;
  // Highlight viền: người SINH RA từ thế hệ trên (có cha/mẹ trong cây) — viền xanh đậm 2px;
  // người嫁 vào (không có cha/mẹ trong cây) giữ viền mảnh mặc định.
  // Viền phân biệt theo nhánh điều kiện (Tailwind lấy class sau cùng trong CSS, không phải
  // trong attribute — nên ghép width+color thành một chuỗi duy nhất):
  // - Sinh ra từ thế hệ trên: viền ĐẬM 2px xanh emerald.
  // - Người嫁 vào / chưa nối cha mẹ trong cây: viền mảnh 1px màu nhạt.
  const borderClass = bornFromAbove
    ? deceased
      ? 'border-2 border-emerald-700/60'
      : 'border-2 border-emerald-600'
    : deceased
      ? 'border border-stone-300/80'
      : 'border border-emerald-900/15';
  return (
    <button
      type="button"
      onClick={() => onSelect(person.id)}
      className={`min-w-44 rounded-xl p-3 text-left transition ${borderClass} ${deceased ? 'bg-stone-100 text-stone-600' : 'bg-white text-stone-900 shadow-md'} ${selected ? 'ring-2 ring-emerald-800 shadow-lg' : 'hover:border-emerald-800/40'}`}
    >
      <div
        className={`mb-2 flex size-14 items-center justify-center overflow-hidden rounded-full ${deceased ? 'bg-stone-200 text-stone-500' : 'bg-emerald-100 text-emerald-800'}`}
      >
        {person.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt={person.fullName} className="size-full object-cover" src={person.avatarUrl} />
        ) : (
          <UserRound size={26} />
        )}
      </div>
      <p className={`font-semibold ${deceased ? 'text-stone-600' : ''}`}>{person.fullName}</p>
      <p className="text-xs text-stone-500">{personYears(person)}</p>
    </button>
  );
}
// nodeTypes phải đặt module scope — tạo inline trong render làm React Flow remount toàn bộ node.
export const nodeTypes = { familyUnit: FamilyUnitNode } as const;
export function FamilyUnitNode(props: NodeProps<FamilyUnitNode>) {
  const { data } = props;
  const isRoot = data.members.some((m) => m.id === data.rootId);
  return (
    <div
      className={`relative flex items-center gap-2 rounded-2xl p-1 ${isRoot ? 'ring-2 ring-emerald-700 ring-offset-2' : ''}`}
    >
      <Handle type="target" position={Position.Top} className="!bg-stone-400" />
      {!!data.generation && (
        <span className="absolute -top-3 left-2 rounded-full bg-emerald-800 px-2 py-0.5 text-[10px] font-bold text-white">
          Đời {data.generation}
        </span>
      )}
      {data.members.map((person, index) => (
        <div key={person.id} className="flex items-center gap-2">
          {index > 0 && <span className="text-lg text-stone-400">⚭</span>}
          <PersonCard
            bornFromAbove={data.bloodIds.includes(person.id)}
            person={person}
            selected={data.selectedId === person.id}
            onSelect={data.onSelect}
          />
        </div>
      ))}
      <Handle type="source" position={Position.Bottom} className="!bg-stone-400" />
    </div>
  );
}
