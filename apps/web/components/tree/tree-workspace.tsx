'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Background, Controls, MiniMap, ReactFlow } from '@xyflow/react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AddPersonForm, type AddFormMode } from '@/components/tree/add-person-form';
import { nodeTypes } from '@/components/tree/family-unit-node';
import { ProfilePanel } from '@/components/tree/profile-panel';
import { TreeToolbar } from '@/components/tree/tree-toolbar';
import { useSession } from '@/hooks/use-session';
import { api, ApiError, clearSession } from '@/lib/api';
import { buildTreeGraph } from '@/lib/tree-layout';
import type { FamilyWithRole, Person, PersonDetail, SubtreeResponse } from '@cay-gia-pha/shared';

function Skeleton({ text }: { text: string }) {
  return (
    <div className="flex h-[60vh] items-center justify-center text-stone-500">
      <span className="mr-3 size-5 animate-spin rounded-full border-2 border-stone-300 border-t-emerald-800" />
      {text}
    </div>
  );
}

export function TreeWorkspace() {
  const router = useRouter();
  const { status } = useSession();
  const [familiesError, setFamiliesError] = useState<string | null>(null);
  const [families, setFamilies] = useState<FamilyWithRole[] | null>(null);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [persons, setPersons] = useState<Person[] | null>(null);
  const [rootId, setRootId] = useState<string | null>(null);
  const [depth, setDepth] = useState(3);
  const [subtree, setSubtree] = useState<SubtreeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [treeLoading, setTreeLoading] = useState(false);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [panelDetail, setPanelDetail] = useState<PersonDetail | null>(null);
  const [panelLoading, setPanelLoading] = useState(false);
  const [form, setForm] = useState<null | { mode: AddFormMode }>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const reload = useCallback(() => setReloadTick((t) => t + 1), []);

  const role = families?.find((f) => f.id === familyId)?.myRole ?? 'MEMBER';

  const searchParams = useSearchParams();
  // Chưa đăng nhập → về /login (replace để Back không quay lại trang khóa).
  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/login');
  }, [status, router]);
  // Danh sách dòng họ của user. `pnpm dev` bật web trước API vài giây — fetch fail
  // sẽ TỰ THỬ LẠI (3 lần, cách 1.5s) thay vì kẹt spinner vĩnh viễn (bug owner gặp).
  useEffect(() => {
    if (status !== 'authenticated') return;
    let cancelled = false;
    const attempt = async (left: number): Promise<void> => {
      try {
        const rows = await api<FamilyWithRole[]>('/families');
        if (cancelled) return;
        setFamilies(rows);
        setFamilyId((current) => current ?? rows[0]?.id ?? null);
        setFamiliesError(null);
      } catch (err) {
        if (cancelled) return;
        if (left > 0) {
          setFamiliesError(`Không kết nối được máy chủ — thử lại (${left})…`);
          await new Promise((r) => setTimeout(r, 1500));
          if (!cancelled) return attempt(left - 1);
        } else setFamiliesError(err instanceof ApiError ? err.message : 'Không tải được dòng họ.');
      }
    };
    void attempt(3);
    return () => {
      cancelled = true;
    };
  }, [status, router, reloadTick]);
  // Người trong dòng họ (cho bộ chọn người gốc + empty state).
  useEffect(() => {
    if (!familyId) return;
    let cancelled = false;
    api<Person[]>(`/families/${familyId}/persons`)
      .then((rows) => {
        if (!cancelled) {
          setPersons(rows);
          setRootId((current) =>
            current && rows.some((p) => p.id === current) ? current : (rows[0]?.id ?? null),
          );
          // Auto-select người từ ?focus=personId (deep link từ /search)
          const focusId = searchParams.get('focus');
          if (focusId && rows.some((p) => p.id === focusId)) {
            setSelectedPersonId(focusId);
          }
        }
      })
      .catch((err) => {
        if (!cancelled)
          setError(err instanceof ApiError ? err.message : 'Không tải được danh sách người.');
      });
    return () => {
      cancelled = true;
    };
  }, [familyId, reloadTick, searchParams]);
  // Cây theo người gốc + depth.
  useEffect(() => {
    if (!rootId) return;
    let cancelled = false;
    setTreeLoading(true);
    api<SubtreeResponse>(`/persons/${rootId}/subtree?depth=${depth}`)
      .then((data) => {
        if (!cancelled) {
          setSubtree(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Không tải được cây.');
      })
      .finally(() => {
        if (!cancelled) setTreeLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rootId, depth, reloadTick]);
  // Hồ sơ người đang chọn trong panel.
  useEffect(() => {
    if (!selectedPersonId) {
      setPanelDetail(null);
      return;
    }
    let cancelled = false;
    setPanelLoading(true);
    api<PersonDetail>(`/persons/${selectedPersonId}`)
      .then((detail) => {
        if (!cancelled) setPanelDetail(detail);
      })
      .catch((err) => {
        if (!cancelled) {
          setSelectedPersonId(null);
          setError(err instanceof ApiError ? err.message : 'Không tải được hồ sơ.');
        }
      })
      .finally(() => {
        if (!cancelled) setPanelLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPersonId, reloadTick]);

  const selectedPerson = useMemo(
    () => subtree?.persons.find((p) => p.id === selectedPersonId) ?? null,
    [subtree, selectedPersonId],
  );
  const { nodes, edges } = useMemo(
    () =>
      subtree
        ? buildTreeGraph(subtree, { selectedId: selectedPersonId, onSelect: setSelectedPersonId })
        : { nodes: [], edges: [] },
    [subtree, selectedPersonId],
  );

  // families null + có lỗi = API chưa lên/kết nối hỏng — hiện lỗi + nút thử lại,
  // không kẹt spinner vĩnh viễn (owner từng gặp màn 'trắng không thông tin').
  if (status !== 'authenticated' || families === null) {
    if (familiesError && status === 'authenticated')
      return (
        <div className="mx-auto max-w-md pt-24">
          <Card className="p-6 text-center">
            <p className="text-red-800">{familiesError}</p>
            <Button className="mt-4" onClick={reload}>
              Thử lại
            </Button>
          </Card>
        </div>
      );
    return <Skeleton text="Đang tải dòng họ…" />;
  }
  if (error && !subtree)
    return (
      <div className="mx-auto max-w-md pt-24">
        <Card className="p-6 text-center">
          <p className="text-red-800">{error}</p>
          <Button className="mt-4" variant="outline" onClick={reload}>
            Thử lại
          </Button>
        </Card>
      </div>
    );

  // families rỗng = tài khoản không thuộc dòng họ nào (thường do DB đã reset) —
  // không để canvas trắng im: hiện hướng dẫn + nút đăng nhập lại.
  if (families.length === 0)
    return (
      <div className="mx-auto max-w-md pt-24">
        <Card className="p-8 text-center">
          <h2 className="font-serif text-2xl text-stone-800">Tài khoản chưa thuộc dòng họ nào</h2>
          <p className="mt-2 text-sm text-stone-600">
            Phiên đăng nhập có thể đã cũ (dữ liệu dev vừa được tạo lại). Hãy đăng nhập lại.
          </p>
          <Button
            className="mt-5"
            onClick={() => {
              clearSession();
              router.replace('/login');
            }}
          >
            Đăng nhập lại
          </Button>
        </Card>
      </div>
    );

  if (persons !== null && persons.length === 0) {
    return (
      <>
        <TreeToolbar
          families={families}
          familyId={familyId!}
          onFamilyChange={(id) => {
            setFamilyId(id);
            setPersons(null);
            setSubtree(null);
            setSelectedPersonId(null);
            setRootId(null);
          }}
          persons={persons}
          rootId={rootId}
          onRootChange={setRootId}
          depth={depth}
          onDepthChange={setDepth}
        />
        <Card className="mx-auto mt-8 max-w-md p-10 text-center">
          <h2 className="font-serif text-2xl text-stone-800">Dòng họ chưa có ai trong gia phả</h2>
          <p className="mt-2 text-sm text-stone-600">
            {role === 'MEMBER'
              ? 'Gửi đề xuất thêm người — quản trị dòng họ sẽ duyệt và đưa vào cây.'
              : 'Bắt đầu bằng người đầu tiên của dòng họ (thường là tổ tiên xa nhất).'}
          </p>
          <Button className="mt-5" onClick={() => setForm({ mode: 'FIRST' })}>
            {role === 'MEMBER' ? 'Gửi đề xuất thêm người' : 'Thêm người đầu tiên'}
          </Button>
        </Card>
        {form && familyId && (
          <AddPersonForm
            familyId={familyId}
            role={role}
            mode={form.mode}
            relatedPerson={null}
            editPerson={null}
            onCreated={reload}
            onClose={() => setForm(null)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <TreeToolbar
        families={families}
        familyId={familyId!}
        onFamilyChange={(id) => {
          setFamilyId(id);
          setPersons(null);
          setSubtree(null);
          setSelectedPersonId(null);
          setRootId(null);
        }}
        persons={persons ?? []}
        rootId={rootId}
        onRootChange={(id) => {
          setRootId(id);
          setSelectedPersonId(null);
        }}
        depth={depth}
        onDepthChange={setDepth}
      />
      {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <div className="flex h-[calc(100vh-220px)] min-h-[420px] gap-4">
        <div className="relative flex-1 overflow-hidden rounded-2xl border border-emerald-950/10 bg-[#f5f5eb]">
          {treeLoading && (
            <div className="absolute right-4 top-4 z-10 rounded-full bg-white/90 px-3 py-1 text-xs text-stone-600 shadow">
              Đang tải cây…
            </div>
          )}
          {subtree && !treeLoading && nodes.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-stone-500">
              Chưa hiển thị được ai ở phạm vi này — thử tăng số thế hệ hoặc đổi người gốc.
            </div>
          )}
          <div className="absolute bottom-4 right-4 z-10 rounded-lg bg-white/90 px-3 py-1.5 text-xs text-stone-600 shadow">
            <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm border-2 border-emerald-600 align-middle" />
            Viền đậm: sinh ra từ thế hệ trên
          </div>
          {subtree?.truncated && (
            <div className="absolute bottom-4 left-4 z-10 rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-900 shadow">
              Cây còn nhiều người hơn — tăng &quot;Số thế hệ&quot; hoặc chọn người gốc sát nhánh cần
              xem.
            </div>
          )}
          {subtree && (
            <ReactFlow
              key={`${rootId}:${depth}`}
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.15 }}
              minZoom={0.05}
              nodesDraggable={false}
              nodesConnectable={false}
              edgesFocusable={false}
            >
              <Background gap={20} color="#d9e5d4" />
              <Controls />
              <MiniMap pannable zoomable />
            </ReactFlow>
          )}
        </div>
        {selectedPersonId && (
          <ProfilePanel
            key={selectedPersonId}
            detail={panelDetail}
            loading={panelLoading}
            role={role}
            familyId={familyId ?? ''}
            onAvatarUploaded={reload}
            onSaved={reload}
            onClose={() => setSelectedPersonId(null)}
            onSelectPerson={setSelectedPersonId}
            onAddChild={() => setForm({ mode: 'CHILD' })}
            onAddSpouse={() => setForm({ mode: 'SPOUSE' })}
            onEdit={() => setForm({ mode: 'EDIT' })}
          />
        )}
      </div>
      {form && familyId && (
        <AddPersonForm
          key={form.mode}
          familyId={familyId}
          role={role}
          mode={form.mode}
          relatedPerson={form.mode === 'CHILD' || form.mode === 'SPOUSE' ? selectedPerson : null}
          editPerson={form.mode === 'EDIT' ? selectedPerson : null}
          onCreated={reload}
          onClose={() => setForm(null)}
        />
      )}
    </>
  );
}
