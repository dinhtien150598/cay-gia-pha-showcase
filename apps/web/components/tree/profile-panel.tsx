'use client';
import { X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { api, ApiError } from '@/lib/api';
import { AvatarUpload } from '@/components/ui/avatar-upload';
import { genderLabel, groupRelations, personYears } from '@/lib/person';
import type { Person, PersonDetail, Role } from '@cay-gia-pha/shared';

const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800';

// Form sửa hồ sơ NGAY TRONG panel — ADMIN/EDITOR lưu trực tiếp (PATCH), MEMBER không thấy
// (MEMBER dùng luồng đề xuất qua modal "Đề xuất sửa hồ sơ").
function InlineEditForm({
  detail,
  familyId,
  onSaved,
  onCancel,
}: {
  detail: PersonDetail;
  familyId: string;
  onSaved(): void;
  onCancel(): void;
}) {
  const [values, setValues] = useState({
    fullName: detail.fullName,
    gender: detail.gender ?? '',
    birthDate: detail.birthDate?.slice(0, 10) ?? '',
    deathDate: detail.deathDate?.slice(0, 10) ?? '',
    isLiving: detail.isLiving,
    hometown: detail.hometown ?? '',
    biography: detail.biography ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({
      ...v,
      [key]: key === 'isLiving' ? e.target.value !== 'false' : e.target.value,
    }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/persons/${detail.id}`, {
        method: 'PATCH',
        body: {
          fullName: values.fullName.trim(),
          ...(values.gender ? { gender: values.gender } : {}),
          ...(values.birthDate ? { birthDate: values.birthDate } : {}),
          ...(!values.isLiving && values.deathDate ? { deathDate: values.deathDate } : {}),
          isLiving: values.isLiving,
          ...(values.hometown.trim() ? { hometown: values.hometown.trim() } : {}),
          ...(values.biography.trim() ? { biography: values.biography.trim() } : {}),
        },
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không lưu được hồ sơ.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="mt-4 space-y-3" onSubmit={submit}>
      <Field label="Họ tên">
        <input className={inputClass} onChange={set('fullName')} required value={values.fullName} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Giới tính">
          <Select className="mt-1 w-full" onChange={set('gender')} value={values.gender}>
            <option value="">—</option>
            <option value="MALE">Nam</option>
            <option value="FEMALE">Nữ</option>
            <option value="OTHER">Khác</option>
          </Select>
        </Field>
        <Field label="Còn sống?">
          <Select
            className="mt-1 w-full"
            onChange={set('isLiving')}
            value={String(values.isLiving)}
          >
            <option value="true">Còn sống</option>
            <option value="false">Đã mất</option>
          </Select>
        </Field>
        <Field label="Ngày sinh">
          <input
            className={inputClass}
            onChange={set('birthDate')}
            type="date"
            value={values.birthDate}
          />
        </Field>
        {!values.isLiving && (
          <Field label="Ngày mất">
            <input
              className={inputClass}
              onChange={set('deathDate')}
              type="date"
              value={values.deathDate}
            />
          </Field>
        )}
      </div>
      <Field label="Quê quán">
        <input className={inputClass} onChange={set('hometown')} value={values.hometown} />
      </Field>
      <Field label="Tiểu sử">
        <textarea
          className={inputClass}
          onChange={set('biography')}
          rows={3}
          value={values.biography}
        />
      </Field>
      {error && <Notice>{error}</Notice>}
      <div className="flex gap-2">
        <Button disabled={busy} type="submit">
          {busy ? 'Đang lưu…' : 'Lưu'}
        </Button>
        <Button onClick={onCancel} type="button" variant="outline">
          Huỷ
        </Button>
      </div>
    </form>
  );
}

function RelationList({
  title,
  persons,
  onSelectPerson,
}: {
  title: string;
  persons: Person[];
  onSelectPerson(id: string): void;
}) {
  if (!persons.length) return null;
  return (
    <div>
      <p className="text-xs font-bold tracking-[0.15em] text-stone-500">{title.toUpperCase()}</p>
      <ul className="mt-1 space-y-1">
        {persons.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="text-sm font-medium text-emerald-900 hover:underline"
              onClick={() => onSelectPerson(p.id)}
            >
              {p.fullName}
            </button>{' '}
            <span className="text-xs text-stone-500">{personYears(p)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProfilePanel({
  detail,
  loading,
  role,
  familyId,
  onAvatarUploaded,
  onSaved,
  onClose,
  onAddChild,
  onAddSpouse,
  onEdit,
  onSelectPerson,
}: {
  detail: PersonDetail | null;
  loading: boolean;
  role: Role;
  familyId: string;
  onAvatarUploaded(): void;
  /** Gọi sau khi sửa hồ sơ/đổi ảnh thành công — workspace reload cây + panel. */
  onSaved(): void;
  onClose(): void;
  onAddChild(): void;
  onAddSpouse(): void;
  onEdit(): void;
  onSelectPerson(id: string): void;
}) {
  // ADMIN/EDITOR sửa hồ sơ ngay trong panel; MEMBER giữ luồng đề xuất qua modal.
  const [editing, setEditing] = useState(false);
  const canEdit = role !== 'MEMBER';
  return (
    <aside className="w-80 shrink-0 overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-serif text-2xl text-emerald-950">
          {loading && !detail ? 'Đang tải…' : detail?.fullName}
        </h2>
        <button
          aria-label="Đóng"
          className="text-stone-400 hover:text-stone-700"
          onClick={onClose}
          type="button"
        >
          <X size={18} />
        </button>
      </div>
      {detail && editing && canEdit ? (
        <InlineEditForm
          detail={detail}
          familyId={familyId}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            onSaved();
          }}
        />
      ) : (
        detail && (
          <>
            <div className="mt-4 flex items-center gap-3">
              <div className="relative">
                {detail.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={detail.avatarUrl}
                    alt={detail.fullName}
                    className="size-24 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex size-24 items-center justify-center rounded-full bg-emerald-100 font-serif text-4xl text-emerald-800">
                    {detail.fullName.charAt(0)}
                  </div>
                )}
                {canEdit && (
                  <AvatarUpload
                    onDone={onAvatarUploaded}
                    path={`/families/${familyId}/persons/${detail.id}/avatar`}
                  />
                )}
              </div>
              <div>
                <p className="text-sm text-stone-600">
                  {personYears(detail)}
                  {!detail.isLiving && ' · đã mất'} · {genderLabel(detail)}
                </p>
                {canEdit && <p className="mt-1 text-xs text-stone-400">Bấm máy ảnh để đổi ảnh</p>}
              </div>
            </div>
            {detail.hometown && (
              <p className="mt-3 text-sm text-stone-600">Quê: {detail.hometown}</p>
            )}
            {detail.biography && (
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-stone-700">
                {detail.biography}
              </p>
            )}
            <div className="mt-5 space-y-4">
              <RelationList
                title="Cha mẹ"
                persons={groupRelations(detail).parents}
                onSelectPerson={onSelectPerson}
              />
              <RelationList
                title="Vợ / chồng"
                persons={groupRelations(detail).spouses}
                onSelectPerson={onSelectPerson}
              />
              <RelationList
                title="Con"
                persons={groupRelations(detail).children}
                onSelectPerson={onSelectPerson}
              />
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button onClick={onAddChild}>＋ Thêm con</Button>
              <Button variant="outline" onClick={onAddSpouse}>
                ＋ Thêm vợ/chồng
              </Button>
              {canEdit ? (
                <Button variant="outline" onClick={() => setEditing(true)}>
                  ✎ Sửa tại panel
                </Button>
              ) : (
                <Button variant="outline" onClick={onEdit}>
                  Đề xuất sửa hồ sơ
                </Button>
              )}
            </div>
            {role === 'MEMBER' && (
              <p className="mt-3 text-xs leading-5 text-stone-500">
                Bạn là thành viên: thao tác sẽ được gửi làm đề xuất, chờ quản trị dòng họ duyệt.
              </p>
            )}
          </>
        )
      )}
    </aside>
  );
}
