'use client';
// Molecule: bảng chi tiết payload của ChangeRequest — nhãn tiếng Việt + tra tên người cho
// relationTo (dùng lại ở /requests và sau này ở /history nếu cần).
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Person } from '@cay-gia-pha/shared';

const fieldLabel: Record<string, string> = {
  fullName: 'Họ tên',
  gender: 'Giới tính',
  birthDate: 'Ngày sinh',
  deathDate: 'Ngày mất',
  isLiving: 'Còn sống',
  hometown: 'Quê quán',
  biography: 'Tiểu sử',
  personId: 'Người cần sửa',
  relationTo: 'Quan hệ với',
  relationType: 'Loại quan hệ',
  fromPersonId: 'Từ người',
  toPersonId: 'Với người',
};
const genderLabel: Record<string, string> = { MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' };
const relationLabel: Record<string, string> = { PARENT_CHILD: 'Cha/mẹ → con', SPOUSE: 'Vợ/chồng' };

function display(key: string, value: unknown): string {
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (key === 'gender' && typeof value === 'string') return genderLabel[value] ?? value;
  if (key === 'relationType' && typeof value === 'string') return relationLabel[value] ?? value;
  return String(value);
}

export function PayloadDetails({ payload }: { payload: Record<string, unknown> }) {
  const [personNames, setPersonNames] = useState<Record<string, string>>({});
  const personKeys = ['relationTo', 'personId', 'fromPersonId', 'toPersonId'];
  // Tra tên thật cho các id người trong payload (một lượt khi mở chi tiết).
  useEffect(() => {
    const ids = personKeys
      .map((key) => payload[key])
      .filter((value): value is string => typeof value === 'string');
    let cancelled = false;
    for (const id of ids) {
      if (personNames[id]) continue;
      api<Person>(`/persons/${id}`)
        .then((person) => {
          if (!cancelled) setPersonNames((prev) => ({ ...prev, [id]: person.fullName }));
        })
        .catch(() => undefined); // id lạ → hiện nguyên id
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const entries = Object.entries(payload);
  if (!entries.length) return null;
  return (
    <dl className="mt-3 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 rounded-lg bg-stone-50 p-3 text-sm">
      {entries.map(([key, value]) => (
        <div key={key} className="contents">
          <dt className="text-stone-500">{fieldLabel[key] ?? key}</dt>
          <dd className="font-medium text-stone-800">
            {typeof value === 'string' && personKeys.includes(key)
              ? (personNames[value] ?? `${value.slice(0, 10)}…`)
              : display(key, value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
