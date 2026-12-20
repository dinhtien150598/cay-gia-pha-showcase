import dagre from 'dagre';
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { Person, Relationship, SubtreeResponse } from '@cay-gia-pha/shared';

// Vợ/chồng gộp thành 1 node "family unit" (union-find trên SPOUSE) → luôn cạnh nhau cùng hàng,
// dagre chỉ cần xếp các unit theo cạnh PARENT_CHILD (from=cha/mẹ → to=con).
const NODE_W = 176;
// Node cao hơn để chứa ảnh đại diện 56px (avatar to dễ nhìn theo yêu cầu owner).
const NODE_H = 124;
const PERSON_GAP = 36;
const unitWidth = (count: number) => count * NODE_W + (count - 1) * PERSON_GAP;
type FamilyUnitData = {
  members: Person[];
  rootId: string;
  selectedId: string | null;
  generation: number; // đời thứ N tính từ nguồn (nhánh không nối vào nào = đời 1); 0 = không xác định (dính cycle)
  /** Id những người SINH RA từ thế hệ trên (có cạnh cha/mẹ → con trong phạm vi cây) — highlight viền. */
  bloodIds: string[];
  onSelect: (personId: string) => void;
};
export type FamilyUnitNode = Node<FamilyUnitData, 'familyUnit'>;

function unionFind(personIds: string[], relationships: Relationship[]) {
  const parent = new Map(personIds.map((id) => [id, id]));
  const find = (id: string): string => {
    const root = parent.get(id) ?? id;
    if (root !== id) {
      const top = find(root);
      parent.set(id, top);
      return top;
    }
    return root;
  };
  for (const r of relationships)
    if (r.type === 'SPOUSE' && parent.has(r.fromPersonId) && parent.has(r.toPersonId))
      parent.set(find(r.fromPersonId), find(r.toPersonId));
  return find;
}

export function buildTreeGraph(
  subtree: SubtreeResponse,
  options: { selectedId: string | null; onSelect: (personId: string) => void },
): { nodes: FamilyUnitNode[]; edges: Edge[] } {
  const { relationships, rootId } = subtree;
  const { selectedId, onSelect } = options;
  // Thứ tự xác định là BẮT BUỘC: persons xếp theo ngày sinh (con cả trái, con thứ phải
  // theo gia phả truyền thống), không có ngày sinh thì xuống cuối rồi theo tên.
  // Không sort → sau mỗi lần sửa hồ sơ, DB trả dòng khác thứ tự → dagre xếp lại → anh em nhảy chỗ.
  const birthKey = (p: Person) => p.birthDate ?? '9999-12-31';
  const persons = [...subtree.persons].sort(
    (a, b) => birthKey(a).localeCompare(birthKey(b)) || a.fullName.localeCompare(b.fullName, 'vi'),
  );
  const birthOf = new Map(persons.map((p) => [p.id, birthKey(p)]));
  const find = unionFind(
    persons.map((p) => p.id),
    relationships,
  );
  const byId = new Map(persons.map((p) => [p.id, p]));
  const units = new Map<string, Person[]>();
  for (const person of persons) {
    const unit = find(person.id);
    if (!units.has(unit)) units.set(unit, []);
    units.get(unit)!.push(byId.get(person.id)!);
  }
  // Người sinh ra từ thế hệ trên = đầu targets của cạnh PARENT_CHILD (trong phạm vi cây đang xem).
  const bloodIds = new Set(
    relationships.filter((rel) => rel.type === 'PARENT_CHILD').map((rel) => rel.toPersonId),
  );
  // Cạnh cha→con sort theo (ngày sinh cha, ngày sinh con) để con cả luôn bên trái con thứ.
  const parentEdges = [...relationships]
    .filter((rel) => rel.type === 'PARENT_CHILD')
    .sort(
      (a, b) =>
        (birthOf.get(a.fromPersonId) ?? '').localeCompare(birthOf.get(b.fromPersonId) ?? '') ||
        (birthOf.get(a.toPersonId) ?? '').localeCompare(birthOf.get(b.toPersonId) ?? ''),
    );
  const edges: Edge[] = [];
  const seen = new Set<string>();
  for (const r of parentEdges) {
    const source = find(r.fromPersonId);
    const target = find(r.toPersonId);
    if (source === target || !units.has(source) || !units.has(target)) continue;
    const key = `${source}->${target}`;
    if (seen.has(key)) continue; // hai cha/mẹ cùng unit (đã cưới) trỏ một con → vẽ một cạnh
    seen.add(key);
    edges.push({
      id: `pc-${r.id}`,
      source,
      target,
      type: 'smoothstep',
      style: { stroke: '#a8a29e', strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: '#a8a29e' },
    });
  }
  // Số đời của từng unit: BFS trên đồ thị unit theo cạnh PARENT_CHILD — unit không có cạnh vào = đời 1.
  const incoming = new Map<string, number>();
  for (const edge of edges) incoming.set(edge.target, (incoming.get(edge.target) ?? 0) + 1);
  const generation = new Map<string, number>();
  const queue = [...units.keys()].filter((unitId) => !incoming.get(unitId));
  queue.forEach((unitId) => generation.set(unitId, 1));
  while (queue.length) {
    const unitId = queue.shift()!;
    const next = generation.get(unitId)! + 1;
    for (const edge of edges.filter((e) => e.source === unitId)) {
      if (!generation.has(edge.target)) {
        generation.set(edge.target, next);
        queue.push(edge.target);
      }
    }
  }
  const graph = new dagre.graphlib.Graph();
  graph.setGraph({ rankdir: 'TB', nodesep: 48, ranksep: 100, marginx: 24, marginy: 24 });
  graph.setDefaultEdgeLabel(() => ({}));
  for (const [unitId, members] of units)
    graph.setNode(unitId, { width: unitWidth(members.length), height: NODE_H });
  for (const edge of edges) graph.setEdge(edge.source, edge.target);
  dagre.layout(graph);
  // dagre trả toạ độ TÂM node → đổi thành top-left cho React Flow; width/height khai báo khớp style
  // để ResizeObserver của React Flow không đo lại (không nhảy layout sau mount).
  const nodes: FamilyUnitNode[] = [...units.entries()].map(([unitId, members]) => {
    const { x, y } = graph.node(unitId);
    const width = unitWidth(members.length);
    return {
      id: unitId,
      type: 'familyUnit' as const,
      position: { x: x - width / 2, y: y - NODE_H / 2 },
      width,
      height: NODE_H,
      data: {
        members,
        rootId,
        selectedId,
        generation: generation.get(unitId) ?? 0,
        bloodIds: [...bloodIds],
        onSelect,
      },
      draggable: false,
      selectable: false,
      // BẮT BUỘC: khi draggable/selectable đều false và không có onNodeClick, React Flow v12
      // đặt pointer-events:none cho node → click thẻ người lọt qua pane, panel không mở.
      style: { pointerEvents: 'all' },
    };
  });
  return { nodes, edges };
}
