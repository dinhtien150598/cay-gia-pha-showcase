'use client';
import { Camera, FileText, ImageIcon, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Combobox } from '@/components/ui/combobox';
import { SiteNav } from '@/components/site-nav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { useFamilies } from '@/hooks/use-families';
import { useSession } from '@/hooks/use-session';
import { api, apiUpload, ApiError } from '@/lib/api';
import type {
  AlbumDetail,
  AlbumsResponse,
  CreateSourceInput,
  Person,
  Source,
  SourceType,
} from '@cay-gia-pha/shared';

const typeLabel: Record<SourceType, string> = { DOCUMENT: 'Tài liệu', PHOTO: 'Ảnh', OTHER: 'Khác' };
const typeBadge: Record<SourceType, string> = {
  DOCUMENT: 'bg-sky-100 text-sky-900',
  PHOTO: 'bg-amber-100 text-amber-900',
  OTHER: 'bg-stone-100 text-stone-700',
};
const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800';

// ===== Tab Tư liệu =====
function SourcesTab({
  familyId,
  role,
  persons,
}: {
  familyId: string;
  role: ReturnType<typeof useFamilies>['role'];
  persons: Person[];
}) {
  const canEdit = role === 'ADMIN' || role === 'EDITOR';
  const [sources, setSources] = useState<Source[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('DOCUMENT');
  const [personId, setPersonId] = useState<string | null>(null);
  const pendingFile = useRef<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const load = useCallback(() => {
    api<Source[]>(`/families/${familyId}/sources`)
      .then(setSources)
      .catch(() => undefined);
  }, [familyId]);
  useEffect(load, [load]);
  const create = async () => {
    setError(null);
    try {
      const body: CreateSourceInput = {
        title: title.trim(),
        sourceType,
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(personId ? { personId } : {}),
      };
      const created = await api<Source>(`/families/${familyId}/sources`, { method: 'POST', body });
      if (pendingFile.current) {
        try {
          await apiUpload(`/families/${familyId}/sources/${created.id}/file`, pendingFile.current);
        } catch {
          setError('Đã tạo tư liệu nhưng đính kèm file lỗi.');
        }
      }
      setTitle('');
      setDescription('');
      setPersonId(null);
      if (fileRef.current) fileRef.current.value = '';
      pendingFile.current = null;
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không tạo được tư liệu.');
    }
  };
  return (
    <div className="space-y-4">
      {canEdit && (
        <Card className="space-y-3 p-5">
          <h2 className="font-serif text-xl">Thêm tư liệu</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Tên tư liệu">
              <input
                className={inputClass}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Văn khấn cổ của dòng họ"
                value={title}
              />
            </Field>
            <Field label="Loại">
              <Select
                className="mt-1 w-full"
                onChange={(e) => setSourceType(e.target.value as SourceType)}
                value={sourceType}
              >
                {(Object.keys(typeLabel) as SourceType[]).map((value) => (
                  <option key={value} value={value}>
                    {typeLabel[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field hint="Tìm theo tên — bỏ dấu vẫn ra" label="Gắn với người (tùy chọn)">
              <Combobox
                className="mt-1"
                items={persons.map((p) => ({ id: p.id, label: p.fullName }))}
                onValueChange={setPersonId}
                placeholder="— Không gắn —"
                value={personId}
              />
            </Field>
            <Field label="File đính kèm (tùy chọn)">
              <input
                accept="image/*,.pdf"
                className={inputClass}
                ref={fileRef}
                type="file"
                onChange={(e) => (pendingFile.current = e.target.files?.[0] ?? null)}
              />
            </Field>
          </div>
          <Field label="Mô tả / nội dung">
            <textarea
              className={inputClass}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              value={description}
            />
          </Field>
          {error && <Notice>{error}</Notice>}
          <Button disabled={!title.trim()} onClick={create}>
            ＋ Lưu tư liệu
          </Button>
        </Card>
      )}
      {sources === null ? (
        <p className="text-stone-500">Đang tải…</p>
      ) : sources.length === 0 ? (
        <EmptyState>
          Chưa có tư liệu nào. Hãy lưu văn khấn, giấy tờ, truyện kể của dòng họ tại đây.
        </EmptyState>
      ) : (
        <div className="space-y-3 pb-16">
          {sources.map((source) => (
            <Card key={source.id} className="flex flex-wrap items-center gap-4 p-5">
              {source.fileUrl ? (
                <FileText className="shrink-0 text-emerald-800" size={22} />
              ) : (
                <FileText className="shrink-0 text-stone-300" size={22} />
              )}
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="font-serif text-xl">{source.title}</h2>
                  <Badge className={typeBadge[source.sourceType]}>
                    {typeLabel[source.sourceType]}
                  </Badge>
                  {source.person && (
                    <Link className="text-sm text-emerald-900 hover:underline" href="/tree">
                      @{source.person.fullName}
                    </Link>
                  )}
                </div>
                {source.description && (
                  <p className="mt-1 text-sm text-stone-600">{source.description}</p>
                )}
                <p className="mt-1 text-xs text-stone-400">
                  {source.createdBy.displayName} ·{' '}
                  {new Date(source.createdAt).toLocaleDateString('vi-VN')}
                </p>
              </div>
              {source.fileUrl && (
                <a
                  className="text-sm font-semibold text-emerald-900 hover:underline"
                  href={source.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Mở file
                </a>
              )}
              {canEdit && (
                <Button
                  className="px-3 py-2 text-xs"
                  onClick={() =>
                    api(`/families/${familyId}/sources/${source.id}`, { method: 'DELETE' })
                      .then(load)
                      .catch(() => undefined)
                  }
                  variant="outline"
                >
                  <Trash2 size={14} />
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ===== Tab Album =====
function AlbumsTab({
  familyId,
  role,
}: {
  familyId: string;
  role: ReturnType<typeof useFamilies>['role'];
}) {
  const canEdit = role === 'ADMIN' || role === 'EDITOR';
  const [albums, setAlbums] = useState<AlbumsResponse | null>(null);
  const [openAlbum, setOpenAlbum] = useState<AlbumDetail | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const photosRef = useRef<HTMLInputElement>(null);
  const load = useCallback(() => {
    api<AlbumsResponse>(`/families/${familyId}/albums`)
      .then(setAlbums)
      .catch(() => undefined);
  }, [familyId]);
  const loadDetail = useCallback(
    (albumId: string) => {
      api<AlbumDetail>(`/families/${familyId}/albums/${albumId}`)
        .then(setOpenAlbum)
        .catch(() => undefined);
    },
    [familyId],
  );
  useEffect(load, [load]);
  const upload = async (files: FileList | null) => {
    if (!files?.length || !openAlbum) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      for (const file of Array.from(files)) form.append('files', file);
      const token = localStorage.getItem('cay-gia-pha-token');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL ?? '/api'}/families/${familyId}/albums/${openAlbum.id}/photos`,
        { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form },
      );
      if (!response.ok) {
        const payload = await response.json().catch(() => ({ message: 'Lỗi không xác định.' }));
        throw new Error(String(payload.message ?? 'Không tải được ảnh.'));
      }
      loadDetail(openAlbum.id);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được ảnh.');
    } finally {
      setUploading(false);
      if (photosRef.current) photosRef.current.value = '';
    }
  };
  return (
    <div className="space-y-4">
      {error && <Notice>{error}</Notice>}
      {openAlbum ? (
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <Button variant="outline" onClick={() => setOpenAlbum(null)}>
                ← Tất cả album
              </Button>
              <h2 className="mt-2 font-serif text-2xl">{openAlbum.title}</h2>
              {openAlbum.description && (
                <p className="text-sm text-stone-600">{openAlbum.description}</p>
              )}
            </div>
            {canEdit && (
              <div className="flex items-center gap-2">
                <input
                  accept="image/*"
                  className="hidden"
                  multiple
                  onChange={(e) => upload(e.target.files)}
                  ref={photosRef}
                  type="file"
                />
                <Button disabled={uploading} onClick={() => photosRef.current?.click()}>
                  {uploading ? (
                    'Đang tải…'
                  ) : (
                    <>
                      <ImageIcon className="mr-2 inline" size={15} /> Thêm ảnh
                    </>
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    api(`/families/${familyId}/albums/${openAlbum.id}`, { method: 'DELETE' })
                      .then(() => {
                        setOpenAlbum(null);
                        load();
                      })
                      .catch(() => undefined);
                  }}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            )}
          </div>
          {openAlbum.photos.length === 0 ? (
            <EmptyState>Album chưa có ảnh — bấm &quot;Thêm ảnh&quot; để bắt đầu.</EmptyState>
          ) : (
            <div className="grid grid-cols-2 gap-3 pb-16 md:grid-cols-4">
              {openAlbum.photos.map((photo) => (
                <div
                  key={photo.id}
                  className="group relative overflow-hidden rounded-xl border border-stone-200 bg-white"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    alt={photo.caption ?? openAlbum.title}
                    className="aspect-square w-full object-cover"
                    src={photo.url}
                  />
                  {canEdit && (
                    <button
                      aria-label="Xoá ảnh"
                      className="absolute right-2 top-2 hidden rounded-lg bg-white/90 p-1.5 text-red-700 shadow group-hover:block"
                      onClick={() =>
                        api(`/families/${familyId}/albums/${openAlbum.id}/photos/${photo.id}`, {
                          method: 'DELETE',
                        })
                          .then(() => {
                            loadDetail(openAlbum.id);
                            load();
                          })
                          .catch(() => undefined)
                      }
                      type="button"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : albums === null ? (
        <p className="text-stone-500">Đang tải…</p>
      ) : (
        <>
          {canEdit && (
            <Card className="flex flex-wrap items-end gap-3 p-5">
              <div className="min-w-56 flex-1">
                <Field label="Tên album mới">
                  <input
                    className={inputClass}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Lễ giỗ 2025"
                    value={title}
                  />
                </Field>
              </div>
              <Button
                disabled={!title.trim()}
                onClick={() => {
                  api(`/families/${familyId}/albums`, {
                    method: 'POST',
                    body: { title: title.trim() },
                  })
                    .then(() => {
                      setTitle('');
                      load();
                    })
                    .catch((err) =>
                      setError(err instanceof ApiError ? err.message : 'Không tạo được album.'),
                    );
                }}
              >
                <Plus className="mr-1 inline" size={15} /> Tạo album
              </Button>
            </Card>
          )}
          {albums.length === 0 ? (
            <EmptyState>
              <Camera className="mx-auto mb-2 text-stone-300" size={32} />
              Chưa có album nào — tạo album cho lễ giỗ, kỷ niệm của dòng họ.
            </EmptyState>
          ) : (
            <div className="grid grid-cols-2 gap-4 pb-16 md:grid-cols-3">
              {albums.map((album) => (
                <button
                  key={album.id}
                  className="text-left"
                  onClick={() => loadDetail(album.id)}
                  type="button"
                >
                  <Card className="overflow-hidden transition hover:-translate-y-0.5 hover:border-emerald-800/30">
                    {album.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        alt={album.title}
                        className="aspect-video w-full object-cover"
                        src={album.coverUrl}
                      />
                    ) : (
                      <div className="flex aspect-video items-center justify-center bg-stone-100 text-stone-300">
                        <Camera size={28} />
                      </div>
                    )}
                    <div className="p-4">
                      <h2 className="font-serif text-lg">{album.title}</h2>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {album.photoCount} ảnh · {album.createdBy.displayName}
                      </p>
                    </div>
                  </Card>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function GalleryPage() {
  const router = useRouter();
  const { status } = useSession();
  const { families, familyId, setFamilyId, role, error: familiesError } = useFamilies();
  const [tab, setTab] = useState<'sources' | 'albums'>('albums');
  const [persons, setPersons] = useState<Person[]>([]);
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
  }, [status, router]);
  useEffect(() => {
    if (!familyId) return;
    api<Person[]>(`/families/${familyId}/persons`)
      .then(setPersons)
      .catch(() => undefined);
  }, [familyId]);
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6">
      <SiteNav />
      <PageHeader
        eyebrow="LƯU TRỮ DÒNG HỌ"
        title="Tư liệu & kỷ niệm"
        right={
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {families && families.length > 1 && (
              <Select
                value={familyId ?? ''}
                onChange={(e) => setFamilyId(e.target.value)}
                aria-label="Dòng họ"
              >
                {families.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </Select>
            )}
            <div className="flex rounded-lg border border-emerald-800/20 bg-white p-1">
              {(
                [
                  ['albums', 'Album ảnh'],
                  ['sources', 'Tư liệu'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  className={`rounded-md px-4 py-1.5 text-sm font-semibold ${tab === key ? 'bg-emerald-800 text-white' : 'text-stone-600 hover:text-emerald-900'}`}
                  onClick={() => setTab(key)}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        }
      />
      {familiesError && <Notice>{familiesError}</Notice>}
      {familyId && tab === 'albums' && <AlbumsTab familyId={familyId} role={role} />}
      {familyId && tab === 'sources' && (
        <SourcesTab familyId={familyId} role={role} persons={persons} />
      )}
      <div className="pb-16" />
    </main>
  );
}
