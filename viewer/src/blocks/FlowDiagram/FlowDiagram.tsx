import { useMemo } from "react";
import { Badge } from "../../base/Badge/Badge";
import { FlowNode, type FlowNodeData } from "../../base/FlowNode/FlowNode";
import { IdTag } from "../../base/IdTag/IdTag";
import styles from "./FlowDiagram.module.css";
import { ReadError, type ReadErrorKind } from "../../base/ReadError/ReadError";

/* BRQ-0009 플로우 다이어그램 — 0.3.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 9:849 (Block/FlowDiagram)
 * props    nodes · edges · selectedNodeId · onSelectNode · showBranchCondition · emptyMessage
 * 쓰는 곳   SCR-004-A03
 *
 * **플로우 JSON 그대로 그린다.** 단계를 더하거나 빼거나 이어 붙이지 않는다.
 * 분기에서 나가는 선마다 조건과 정책 ID를 보이고, **정책이 없는 분기는
 * '정책 없음'과 빨간 점선으로 구분한다**(QA-03의 그 검사다).
 *
 * 배치는 **깊이에 따른 층 배치**를 직접 계산한다. DEV 4절이 React Flow를
 * 제안했지만 그것은 확정이 아니고(기술 스택 표의 '제안'), 의존성을 늘리기
 * 전에 사람이 정할 일이다. viewer/README.md에 적고 넘긴다.
 *
 * 배치에서 지키는 것 셋이다.
 *
 * 1. **되돌아가는 선은 깊이에서 뺀다.** 유저 플로우에는 순환이 있다(UF-014가
 *    UF-012로, UF-025가 UF-006으로 돌아간다). 깊이를 완화로만 재면 같은 노드가
 *    큐에 거듭 들어가 깊이가 끝없이 오르고 폭이 터진다. 깊이 우선 탐색으로
 *    **쌓여 있는 노드로 가는 선**을 되돌아가는 선으로 골라 내고, 남은 비순환
 *    그래프에서만 최장경로 깊이를 잰다. 되돌아가는 선은 그리기만 한다.
 *    그래서 열의 수가 플로우의 실제 단계 깊이와 같다.
 * 2. **열 안에서는 부모의 y를 따라간다.** 들어온 순서로 쌓지 않고 앞 열에 있는
 *    부모들의 y 평균으로 자리를 잡은 뒤 겹치는 만큼만 아래로 민다.
 * 3. **조건 라벨은 열과 열 사이의 빈 띠에 놓는다.** 띠에는 노드가 없으므로
 *    라벨이 노드를 덮지 않는다. 같은 띠에 라벨이 여럿이면 세로로 어긋나게 쌓는다.
 *
 * 0.3.0 (2026-12-04, 구현 검증 IQ-05) — errorKind·errorPath를 받는다. 값이 서면 블록의
 * 자리에 '읽지 못했습니다'와 경로, 또는 '읽을 수 없습니다' 한 줄만 둔다(Base/ReadError).
 * 설계 props에 없는 제안이다. */

const NODE_W = 180;
const NODE_H = 68;
const COL_GAP = 208;
const ROW_GAP = 24;
/** 조건 라벨은 열 사이 띠(COL_GAP) 안에만 놓는다. 양옆 여백이 LABEL_M이다. */
const LABEL_W = 176;
const LABEL_H = 92;
const LABEL_GAP = 8;
const LABEL_M = 16;
const PAD_BOTTOM = 40;

/** 시험과 렌더러가 같은 수치를 보도록 내보낸다. */
export const FLOW_LAYOUT = {
  NODE_W,
  NODE_H,
  COL_GAP,
  ROW_GAP,
  LABEL_W,
  LABEL_H,
  LABEL_GAP,
  LABEL_M,
} as const;

export interface FlowEdge {
  from: string;
  to: string;
  condition?: string;
  /** 분기에서 나가는 선의 근거 정책. 없으면 '정책 없음'이다. */
  policy?: string | null;
}

export interface FlowDiagramProps {
  nodes?: FlowNodeData[];
  edges?: FlowEdge[];
  selectedNodeId?: string | null;
  onSelectNode?: (id: string) => void;
  /** 분기에서 나가는 선에 조건과 정책을 보일지. */
  showBranchCondition?: boolean;
  emptyMessage?: string;
  /**
   * 읽기 실패의 종류. **설계 props에 없는 prop이다(제안, 2026-12-04 결정).**
   * 'missing'이면 '읽지 못했습니다'와 경로, 'broken'이면 '읽을 수 없습니다'를
   * 블록의 자리에 한 줄로 보이고 나머지는 그리지 않는다(Base/ReadError).
   */
  errorKind?: ReadErrorKind | null;
  /** 읽지 못했거나 깨진 파일의 저장소 경로(제안). 렌더러가 넘긴다. */
  errorPath?: string | null;
}

interface Point {
  x: number;
  y: number;
}

interface LayoutResult {
  pos: Map<string, Point>;
  /** 선의 차례(edges의 index) → 조건 라벨의 왼쪽 위 자리. */
  label: Map<number, Point>;
  /** 되돌아가는 선의 차례. 깊이 계산에서 뺀 선이다. */
  back: Set<number>;
  width: number;
  height: number;
}

function layout(nodes: FlowNodeData[], edges: FlowEdge[]): LayoutResult {
  const ids = nodes.map((n) => n.id);
  const known = new Set(ids);
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const out = new Map<string, { to: string; i: number }[]>();
  const incoming = new Map<string, number>(ids.map((id) => [id, 0]));
  edges.forEach((e, i) => {
    if (!known.has(e.from) || !known.has(e.to)) return;
    out.set(e.from, [...(out.get(e.from) ?? []), { to: e.to, i }]);
    incoming.set(e.to, (incoming.get(e.to) ?? 0) + 1);
  });

  // 1) 깊이 우선 탐색으로 되돌아가는 선을 골라 낸다. 쌓여 있는(아직 끝나지 않은)
  //    노드로 가는 선이 순환을 만드는 선이다. 자기 자신으로 가는 선도 여기 든다.
  const back = new Set<number>();
  const mark = new Map<string, 1 | 2>(); // 1 = 쌓여 있음, 2 = 끝남
  const finished: string[] = [];
  const roots = ids.filter((id) => (incoming.get(id) ?? 0) === 0);
  // 들어오는 선이 없는 노드부터 보고, 그러고도 닿지 못한 노드를 새 시작점으로 삼는다.
  // 닿지 못했다고 맨 끝 열로 밀지 않는다. 노드를 빼지도 않는다.
  for (const start of [...roots, ...ids]) {
    if (mark.has(start)) continue;
    const stack: { id: string; k: number }[] = [{ id: start, k: 0 }];
    mark.set(start, 1);
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const next = out.get(top.id) ?? [];
      if (top.k < next.length) {
        const { to, i } = next[top.k++];
        const m = mark.get(to);
        if (m === 1) back.add(i);
        else if (m === undefined) {
          mark.set(to, 1);
          stack.push({ id: to, k: 0 });
        }
      } else {
        mark.set(top.id, 2);
        finished.push(top.id);
        stack.pop();
      }
    }
  }

  // 2) 남은 비순환 그래프에서 최장경로 깊이를 잰다. 끝난 차례의 역순이 위상 차례다.
  const depth = new Map<string, number>(ids.map((id) => [id, 0]));
  for (let k = finished.length - 1; k >= 0; k--) {
    const id = finished[k];
    const d = depth.get(id) ?? 0;
    for (const { to, i } of out.get(id) ?? []) {
      if (back.has(i)) continue;
      if ((depth.get(to) ?? 0) < d + 1) depth.set(to, d + 1);
    }
  }

  const columns = new Map<number, string[]>();
  for (const id of ids) {
    const d = depth.get(id) ?? 0;
    columns.set(d, [...(columns.get(d) ?? []), id]);
  }
  const maxDepth = Math.max(0, ...[...columns.keys()]);

  // 3) 열 안의 세로 자리. 앞 열에 있는 부모들의 y 평균을 따라가고, 겹치면 아래로 민다.
  const pos = new Map<string, Point>();
  const parents = new Map<string, string[]>();
  edges.forEach((e, i) => {
    if (back.has(i) || !known.has(e.from) || !known.has(e.to)) return;
    if ((depth.get(e.from) ?? 0) >= (depth.get(e.to) ?? 0)) return;
    parents.set(e.to, [...(parents.get(e.to) ?? []), e.from]);
  });

  for (let d = 0; d <= maxDepth; d++) {
    const members = columns.get(d) ?? [];
    const want = members.map((id, order) => {
      const ps = (parents.get(id) ?? [])
        .map((p) => pos.get(p)?.y)
        .filter((y): y is number => y !== undefined);
      const y = ps.length > 0 ? ps.reduce((a, b) => a + b, 0) / ps.length : null;
      return { id, order, y };
    });
    // 부모가 없는 노드는 들어온 차례 그대로 아래에 붙인다.
    want.sort((a, b) => (a.y ?? Infinity) - (b.y ?? Infinity) || a.order - b.order);
    let cursor = 0;
    for (const w of want) {
      const y = Math.round(Math.max(cursor, w.y ?? 0));
      pos.set(w.id, { x: d * (NODE_W + COL_GAP), y });
      cursor = y + NODE_H + ROW_GAP;
    }
  }

  // 4) 조건 라벨. 열과 열 사이의 띠에 놓는다. 띠에는 노드가 없다.
  //    앞으로 가는 선은 출발 열의 오른쪽 띠, 되돌아가는 선은 왼쪽 띠에 놓는다.
  const bands = new Map<number, { i: number; y: number }[]>();
  edges.forEach((e, i) => {
    if (byId.get(e.from)?.type !== "분기") return;
    const a = pos.get(e.from);
    const b = pos.get(e.to);
    if (!a || !b) return;
    const ds = depth.get(e.from) ?? 0;
    const dt = depth.get(e.to) ?? 0;
    const band = dt > ds ? ds : Math.max(ds - 1, 0);
    const y = (a.y + b.y) / 2 + NODE_H / 2 - LABEL_H / 2;
    bands.set(band, [...(bands.get(band) ?? []), { i, y }]);
  });

  const label = new Map<number, Point>();
  for (const [band, list] of bands) {
    const x = band * (NODE_W + COL_GAP) + NODE_W + LABEL_M;
    list.sort((p, q) => p.y - q.y || p.i - q.i);
    let cursor = 0;
    for (const item of list) {
      const y = Math.round(Math.max(cursor, item.y, 0));
      label.set(item.i, { x, y });
      cursor = y + LABEL_H + LABEL_GAP;
    }
  }

  const rights = [
    ...[...pos.values()].map((p) => p.x + NODE_W),
    ...[...label.values()].map((p) => p.x + LABEL_W),
  ];
  const bottoms = [
    ...[...pos.values()].map((p) => p.y + NODE_H),
    ...[...label.values()].map((p) => p.y + LABEL_H),
  ];
  return {
    pos,
    label,
    back,
    width: Math.max(NODE_W, ...rights),
    height: Math.max(NODE_H, ...bottoms) + PAD_BOTTOM,
  };
}

export function FlowDiagram({
  nodes = [],
  edges = [],
  selectedNodeId = null,
  onSelectNode,
  showBranchCondition = false,
  emptyMessage = "비어 있음",
  errorKind = null,
  errorPath = null,
}: FlowDiagramProps) {
  const { pos, label, back, width, height } = useMemo(() => layout(nodes, edges), [nodes, edges]);

  // 읽기 실패면 블록의 자리에 그 한 줄만 둔다(Base/ReadError). 값은 렌더러가 세운다.
  if (errorKind || errorPath) return <ReadError errorKind={errorKind} errorPath={errorPath} />;

  if (nodes.length === 0) {
    return <div className={styles.canvas}><p className={styles.empty}>{emptyMessage}</p></div>;
  }

  const byId = new Map(nodes.map((n) => [n.id, n]));

  return (
    <div className={styles.canvas}>
      <div className={styles.inner} style={{ width, height }}>
        <svg className={styles.edges} width={width} height={height} aria-hidden="true">
          {edges.map((e, i) => {
            const a = pos.get(e.from);
            const b = pos.get(e.to);
            if (!a || !b) return null;
            const x1 = a.x + NODE_W;
            const y1 = a.y + NODE_H / 2;
            const x2 = b.x;
            const y2 = b.y + NODE_H / 2;
            // 되돌아가는 선은 제어점을 바깥으로 빼 돌아가는 모양으로 그린다.
            // 깊이에서만 뺐을 뿐 선은 그대로 그린다.
            const returning = back.has(i) || x2 <= x1;
            const c1 = returning ? x1 + COL_GAP / 2 : (x1 + x2) / 2;
            const c2 = returning ? x2 - COL_GAP / 2 : (x1 + x2) / 2;
            // 분기에서 나가는데 정책이 없으면 빨간 점선으로 구분한다(QA-03).
            const broken = byId.get(e.from)?.type === "분기" && !e.policy;
            return (
              <path
                key={i}
                d={`M ${x1} ${y1} C ${c1} ${y1}, ${c2} ${y2}, ${x2} ${y2}`}
                className={broken ? styles.edgeBroken : styles.edge}
              />
            );
          })}
        </svg>

        {nodes.map((n) => {
          const p = pos.get(n.id)!;
          return (
            <div
              key={n.id}
              className={styles.node}
              data-node-box={n.id}
              style={{ left: p.x, top: p.y, width: NODE_W }}
            >
              <FlowNode
                node={n}
                selected={n.id === selectedNodeId}
                onSelect={onSelectNode ? () => onSelectNode(n.id) : undefined}
              />
            </div>
          );
        })}

        {showBranchCondition &&
          edges.map((e, i) => {
            const p = label.get(i);
            if (!p) return null;
            return (
              <span
                key={`c${i}`}
                className={styles.condition}
                data-edge-label={`${e.from}→${e.to}`}
                title={e.condition}
                style={{ left: p.x, top: p.y, width: LABEL_W, height: LABEL_H }}
              >
                {e.policy ? <IdTag label={e.policy} /> : <Badge label="정책 없음" tone="danger" />}
                {e.condition && <span className={styles.conditionText}>{e.condition}</span>}
              </span>
            );
          })}
      </div>
    </div>
  );
}
