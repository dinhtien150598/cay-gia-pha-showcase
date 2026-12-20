'use client';
import { FormEvent, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { api, ApiError, clearSession } from '@/lib/api';
import type { Person, Role } from '@cay-gia-pha/shared';
import { normalizeForSearch } from '@/lib/person';

export type AddFormMode = 'FIRST' | 'CHILD' | 'SPOUSE' | 'EDIT';
const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800';

export function AddPersonForm({
  familyId,
  role,
  mode,
  relatedPerson,
  editPerson,
  onCreated,
  onClose,
}: {
  familyId: string;
  role: Role;
  mode: AddFormMode;
  relatedPerson: Person | null;
  editPerson: Person | null;
  onCreated(): void;
  onClose(): void;
}) {
  const [values, setValues] = useState({
    fullName: editPerson?.fullName ?? '',
    gender: editPerson?.gender ?? '',
    birthDate: editPerson?.birthDate?.slice(0, 10) ?? '',
    deathDate: editPerson?.deathDate?.slice(0, 10) ?? '',
    isLiving: editPerson?.isLiving ?? true,
    hometown: editPerson?.hometown ?? '',
    biography: editPerson?.biography ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({
      ...v,
      [key]: key === 'isLiving' ? e.target.value !== 'false' : e.target.value,
    }));
  const title =
    mode === 'FIRST'
      ? 'Thêm người đầu tiên'
      : mode === 'CHILD'
        ? `Thêm con của ${relatedPerson?.fullName}`
        : mode === 'SPOUSE'
          ? `Thêm vợ/chồng của ${relatedPerson?.fullName}`
          : `Sửa hồ sơ: ${editPerson?.fullName}`;
  const asMember = role === 'MEMBER';
  // Gom payload: bỏ trường rỗng (DTO IsOptional), ngày dạng YYYY-MM-DD gửi thẳng.
  function buildPayload() {
    return {
      fullName: values.fullName.trim(),
      ...(values.gender ? { gender: values.gender } : {}),
      ...(values.birthDate ? { birthDate: values.birthDate } : {}),
      ...(!values.isLiving && values.deathDate ? { deathDate: values.deathDate } : {}),
      isLiving: values.isLiving,
      ...(values.hometown.trim() ? { hometown: values.hometown.trim() } : {}),
      ...(values.biography.trim() ? { biography: values.biography.trim() } : {}),
    };
  }
  function handleError(err: unknown, fallback: string) {
    // 401 khi refresh chết: hiện lỗi cho người dùng (không tự đá ra login — tránh race khi API restart).
    setError(err instanceof ApiError ? err.message : fallback);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'EDIT') {
        if (asMember) {
          await api(`/families/${familyId}/change-requests`, {
            method: 'POST',
            body: {
              type: 'PERSON_UPDATE',
              payload: { personId: editPerson!.id, ...buildPayload() },
            },
          });
          setNotice('Đã gửi đề xuất sửa hồ sơ, chờ quản trị duyệt.');
        } else {
          await api(`/persons/${editPerson!.id}`, { method: 'PATCH', body: buildPayload() });
          onCreated();
          onClose();
        }
      } else {
        if (asMember) {
          await api(`/families/${familyId}/change-requests`, {
            method: 'POST',
            body: {
              type: 'PERSON_CREATE',
              payload: {
                ...buildPayload(),
                ...(relatedPerson
                  ? {
                      relationTo: relatedPerson.id,
                      relationType: mode === 'CHILD' ? 'PARENT_CHILD' : 'SPOUSE',
                    }
                  : {}),
              },
            },
          });
          setNotice(
            'Đã gửi yêu cầu thêm người, chờ quản trị dòng họ duyệt. Xem trạng thái ở trang "Đề xuất".',
          );
        } else {
          const created = await api<{ id: string }>('/families/' + familyId + '/persons', {
            method: 'POST',
            body: buildPayload(),
          });
          if (mode !== 'FIRST' && relatedPerson) {
            try {
              await api('/persons/relationships', {
                method: 'POST',
                body: {
                  familyId,
                  fromPersonId: relatedPerson.id,
                  toPersonId: created.id,
                  type: mode === 'CHILD' ? 'PARENT_CHILD' : 'SPOUSE',
                },
              });
            } catch (err) {
              onCreated();
              handleError(err, 'Không nối được quan hệ.');
              setError(
                `Đã tạo hồ sơ nhưng chưa nối được quan hệ: ${err instanceof ApiError ? err.message : 'lỗi không xác định'}`,
              );
              setBusy(false);
              return;
            }
          }
          onCreated();
          onClose();
        }
      }
    } catch (err) {
      handleError(err, 'Không kết nối được máy chủ.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <h2 className="font-serif text-2xl text-emerald-950">{title}</h2>
        <form className="mt-4 space-y-3" onSubmit={submit}>
          <label className="block text-sm font-semibold text-stone-700">
            Họ tên
            <input
              required
              className={inputClass}
              value={values.fullName}
              onChange={set('fullName')}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-semibold text-stone-700">
              Giới tính
              <select className={inputClass} value={values.gender} onChange={set('gender')}>
                <option value="">—</option>
                <option value="MALE">Nam</option>
                <option value="FEMALE">Nữ</option>
                <option value="OTHER">Khác</option>
              </select>
            </label>
            <label className="block text-sm font-semibold text-stone-700">
              Còn sống?
              <select
                className={inputClass}
                value={String(values.isLiving)}
                onChange={set('isLiving')}
              >
                <option value="true">Còn sống</option>
                <option value="false">Đã mất</option>
              </select>
            </label>
            <label className="block text-sm font-semibold text-stone-700">
              Ngày sinh
              <input
                type="date"
                className={inputClass}
                value={values.birthDate}
                onChange={set('birthDate')}
              />
            </label>
            {!values.isLiving && (
              <label className="block text-sm font-semibold text-stone-700">
                Ngày mất
                <input
                  type="date"
                  className={inputClass}
                  value={values.deathDate}
                  onChange={set('deathDate')}
                />
              </label>
            )}
          </div>
          <label className="block text-sm font-semibold text-stone-700">
            Quê quán
            <input className={inputClass} value={values.hometown} onChange={set('hometown')} />
          </label>
          <label className="block text-sm font-semibold text-stone-700">
            Tiểu sử
            <textarea
              rows={3}
              className={inputClass}
              value={values.biography}
              onChange={set('biography')}
            />
          </label>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
          {notice && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{notice}</p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              {notice ? 'Đóng' : 'Huỷ'}
            </Button>
            {!notice && (
              <Button type="submit" disabled={busy}>
                {busy ? 'Đang lưu…' : asMember ? 'Gửi đề xuất' : 'Lưu'}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
