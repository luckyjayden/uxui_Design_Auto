import { useMemo } from "react";
import { BoundaryTag } from "../../base/BoundaryTag/BoundaryTag";
import { ScreenNode, type ScreenNodeData } from "../../base/ScreenNode/ScreenNode";
import styles from "./ScreenMap.module.css";
import { ReadError, type ReadErrorKind } from "../../base/ReadError/ReadError";

/* BRQ-0017 화면 지도 — 프로젝트 블록 0.2.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 20:1167 (Block/ScreenMap)
 *          state=Default 20:1095 · state=Empty 20:1163
 *          섹션 '05 Blocks · SCR-008 · 추가 요청' 19:1027
 * 베이스   Base/ScreenNode 18:1041 (Default 18:1023 · Selected 18:1029 ·
 *          Highlighted 18:1035) · Base/BoundaryTag 18:1050 (Out 18:1042 ·
 *          In 18:1046) · Base/IdTag 1:170을 그대로 받아 쓴다
 * 쓰는 곳   SCR-008-A03 화면 지도
 * 버전 범위 ^0
 *
 * 레지스트리에 맞는 블록이 없어 프로젝트 블록으로 만들었고 등록 요청이
 * BRQ-0017이다. 코드 연결이 없으므로 prop 이름은 화면설계서 9절이 제안한
 * 여섯을 **글자 그대로** 받았다(POL-026).
 *
 *   nodes · edges · selectedNodeId · onSelectNode · highlightGroupId · emptyMessage
 *
 * **화면도 이동도 만들지 않는다**(REQ-020, POL-004). `nodes`는 `ia.json`의
 * `items`에서, `edges`는 각 화면의 `transitions`에서 읽혀 넘어온 것이고 블록은
 * 받은 것을 하나도 빼지 않고 그린다. 수를 세어 보이는 일도 하지 않는다 —
 * 그것은 A02의 몫이다.
 *
 * **받은 이동을 모두 긋는다. 묶지 않는다.** 시안 20:1095은 보기 좋게 27건 중
 * 9건만 그렸고 그림 아래에 그렇게 적혀 있다. 실제 뷰어는 `edges`를 그대로
 * 돌며 한 줄에 선 하나를 긋고, **같은 두 화면 사이라도 `trigger`가 다르면
 * 화살표를 따로 긋는다**(A03 디스크립션 3번). `ia.json`에는 그런 짝이 실제로
 * 있다 — SCR-006 → SCR-002가 '검증 결과가 없어 진행 현황으로 돌아간다'와
 * '헤더의 뒤로가기를 눌러 진행 현황으로 돌아간다' 둘이다. 같은 짝을 하나로
 * 묶는 코드가 이 파일 어디에도 없고, 시험이 그것을 못 박는다.
 *
 * **선은 누르는 자리가 아니다**(화면설계서 9절의 가름표). 누르는 것은 카드뿐이고
 * 눌러도 화면을 옮기지 않는다. 그 화면을 고른 것으로 표시할 뿐이다.
 *
 * ---
 * 배치는 직접 잰다. BRQ-0009가 쓴 층 배치와 **깊이를 재는 법이 다르다.**
 *
 * 1. **깊이는 너비 우선(최단 거리)으로 잰다.** 최장경로로 재면 SCR-008이
 *    SCR-002 → SCR-003 → SCR-008을 타고 3열로 밀리는데, 시안 20:1095은
 *    SCR-003~SCR-008을 **한 열에** 세운다. 들어오는 선이 없는 화면부터 너비
 *    우선으로 재면 SCR-001 = 0, SCR-002 = 1, 나머지 여섯 = 2가 되어 시안과
 *    같아진다. `ia.json`처럼 **모든 화면에 들어오는 선이 있어 뿌리가 없는**
 *    그래프에서는 `nodes`의 첫 줄을 시작점으로 삼는다(SCR-001이다).
 * 2. **열 안의 차례는 받은 차례 그대로다**(POL-009). 다시 정렬하지 않는다.
 * 3. **열은 세로로 가운데 맞춘다.** 시안에서 SCR-001의 가운데(324)가 오른쪽
 *    열 전체의 가운데(323.5)와 같았다.
 * 4. **선은 ㄱ자로 긋는다.** 앞으로 가는 선은 출발 열 오른쪽의 세로 길로,
 *    되돌아가는 선은 출발 열 왼쪽의 세로 길로, 같은 열끼리는 지도 오른쪽
 *    바깥으로 돌린다(시안의 SCR-003 → SCR-008이 그렇게 돌아간다).
 * 5. **같은 두 화면 사이의 선이 여럿이면 세로로 벌린다.** 벌리지 않으면 선도
 *    화살촉도 글도 서로 덮어 '둘을 따로 긋는다'가 눈에 보이지 않는다.
 *
 * 예외 셋을 이 블록이 받는다(SCR-008-A03).
 *   - 화면이 하나도 없으면 '비어 있음'을 보이고 다른 화면으로 가지 않는다
 *     → `emptyMessage` (예외 5·8번)
 *   - 이동이 하나도 없으면 화살표 없이 카드만 늘어놓는다. 선을 지어내지 않는다
 *     (예외 6번)
 *   - 대상이 `items`에 없는 이동은 화살표를 긋지 않고 출발 카드에 끊긴 표시만
 *     붙인다 → `broken` (예외 7번, POL-011)
 * 나머지 예외는 A02·A04·A05가 받는다.
 *
 * 0.2.0 (2026-12-04, 구현 검증 IQ-05) — errorKind·errorPath를 받는다. 값이 서면 블록의
 * 자리에 '읽지 못했습니다'와 경로, 또는 '읽을 수 없습니다' 한 줄만 둔다(Base/ReadError).
 * 설계 props에 없는 제안이다. */

/* ---- 시안에서 잰 값. 모두 Block/ScreenMap 20:1095를 픽셀로 재어 옮겼다 ---- */

/** 카드 220 × 88. */
const NODE_W = 220;
const NODE_H = 88;
/** 카드 사이 8. 시안의 세로 간격이 96이고 카드가 88이었다. */
const ROW_GAP = 8;
/**
 * 열 사이 340. 시안의 SCR-002 오른쪽(579)과 오른쪽 열 왼쪽(920) 사이다.
 * **시안의 첫 열 사이는 100이다.** 거기 붙는 글이 하나뿐이라 선 아래로 접어
 * 넣었기 때문인데, 뷰어는 어떤 `ia.json`을 받을지 모르므로 글이 들어가는 쪽
 * 하나로 맞춘다. 좁은 쪽을 쓰면 긴 `trigger`가 카드를 덮는다.
 */
const COL_GAP = 340;
/** 판 가장자리 여백. 시안의 SCR-001 왼쪽이 40, 첫 카드 위가 40이었다. */
const PAD = 40;
/** 카드 옆면과 세로 길 사이 40. 시안의 579 → 619.5다. */
const LANE = 40;
/** 한 열에 카드가 여럿이면 세로 길을 이만큼씩 어긋나게 낸다. */
const LANE_STEP = 16;
/** 세로 길과 글 사이 12. 시안의 619.5 → 630이다. */
const LABEL_INSET = 12;
/** 글 상자. 열 사이 340에서 길과 여백을 뺀 너비다. */
const LABEL_W = 268;
/** 글 두 줄(12 × 1.45 × 2 = 34.8). */
const LABEL_H = 36;
/** 글 여럿이 겹칠 때 벌리는 사이. */
const LABEL_GAP = 4;
/** 글 상자 아래와 가로 선 사이 4. 시안에서 글 먹이 선 위 7에서 끝났다. */
const LABEL_LIFT = 4;
/** 꼬리표를 켰을 때 글 상자가 커지는 만큼(꼬리표 24 + 사이 4). */
const TAG_H = 28;
/** 같은 열끼리 잇는 선이 지도 바깥으로 도는 거리 60. 시안의 1139 → 1199.5다. */
const BACK_DETOUR = 60;
/** 바깥으로 도는 선이 여럿이면 이만큼씩 더 바깥으로 낸다. */
const BACK_STEP = 24;
/** 묶음 테두리와 카드 사이 12. 시안의 920 → 908, 1139 → 1151, 223 → 235다. */
const GROUP_PAD = 12;
/** 묶음 테두리 위쪽은 이름표가 들어가 30이다. 시안의 40 → 10이다. */
const GROUP_TOP = 30;
/** 묶음 이름표 자리. 시안의 테두리(908, 10) → 글(916, 16)이다. */
const GROUP_LABEL_X = 8;
const GROUP_LABEL_Y = 6;
/** 화살촉. 시안에서 앞끝에서 5.5 물러나 위아래로 4.75 벌어졌다. */
const ARROW_X = 6;
const ARROW_Y = 5;
/** 같은 짝의 선이 여럿일 때 세로로 벌리는 사이. */
const PAIR_SPREAD = 14;

/** 시험과 08 render가 같은 수치를 보도록 내보낸다. */
export const SCREEN_MAP_LAYOUT = {
  NODE_W,
  NODE_H,
  ROW_GAP,
  COL_GAP,
  PAD,
  LANE,
  LABEL_W,
  LABEL_H,
  BACK_DETOUR,
  GROUP_PAD,
  GROUP_TOP,
} as const;

/** 빈 상태(20:1163)의 둘째 줄. 시안에 적힌 글자 그대로다. */
const EMPTY_DESCRIPTION = "정보 구조도에 그릴 화면이 없습니다.";

export interface ScreenMapEdge {
  /** 출발 화면 ID. */
  from: string;
  /** 도착 화면 ID. `items`에 없으면 `broken`이 선다. */
  to: string;
  /** `transitions`의 `trigger`. 글자 그대로 선에 붙는다. */
  trigger?: string;
  /** 대상 화면이 `items`에 없다(POL-011). 화살표를 긋지 않는다. */
  broken?: boolean;
}

export interface ScreenMapProps {
  /** 늘어놓을 화면 카드. 받은 차례 그대로 둔다(POL-009). */
  nodes?: ScreenNodeData[];
  /** 그을 이동. **하나도 빼지 않는다.** 같은 짝도 묶지 않는다. */
  edges?: ScreenMapEdge[];
  /** 지금 고른 화면. */
  selectedNodeId?: string | null;
  /** 카드를 눌렀을 때. 화면 ID를 넘긴다. 화면을 옮기지 않는다. */
  onSelectNode?: (screenId: string) => void;
  /** A06에서 고른 작업 단위. 그 묶음에 속한 카드를 묶어 강조한다. */
  highlightGroupId?: string | null;
  /** 화면이 하나도 없을 때 보일 말. */
  emptyMessage?: string;
  /**
   * 묶음 이름표에 함께 보일 이름. **설계 props에 없는 prop이다(제안).**
   *
   * 시안 20:1095의 묶음 테두리에 'WU-002 문서와 플로우 보기'가 붙어 있는데
   * `nodes[].unitId`는 ID만 들고 오고 props 여섯에 이름을 받을 자리가 없다.
   * BRQ-0020의 `errorPath`, BRQ-0018의 `selectedScreenId`와 같은 꼴로 비워
   * 두고 넘긴다 — 설계와 블록 가운데 어느 쪽을 고칠지는 사람이 정한다(POL-026).
   * 넘어오지 않으면 묶음 ID만 보인다. 이름을 지어내지 않는다(POL-004).
   */
  highlightGroupTitle?: string | null;
  /**
   * 묶음 테두리를 넘는 이동에 Base/BoundaryTag를 붙일지.
   * **설계 props에 없는 prop이고 기본이 꺼짐이다(제안).**
   *
   * Base/BoundaryTag(18:1050)가 SCR-008 섹션에 함께 있는데 시안 20:1095는
   * 묶음을 강조한 상태에서도 꼬리표를 하나도 그리지 않았고, A03의 디스크립션과
   * 예외에도 꼬리표 이야기가 없다. 꺼 두면 시안과 글자 그대로 같은 그림이 되고,
   * 켜면 **받은 값만으로 가릴 수 있는 것**(`highlightGroupId`와
   * `nodes[].unitId`)을 바탕으로 넘는 선에 꼬리표를 붙인다. 어느 영역이
   * 꼬리표를 쥐는지는 사람이 정한다(POL-026).
   */
  showBoundaryTags?: boolean;
  /**
   * 빈 상태의 둘째 줄. **설계 props에 없는 prop이다(제안).**
   *
   * 시안 20:1163이 '비어 있음' 아래에 한 줄을 더 적는데 props 여섯에는
   * `emptyMessage` 하나뿐이다. 시안의 글을 기본값으로 두고 넘긴다.
   */
  emptyDescription?: string;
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

interface EdgeDraw {
  /** `edges`에서의 차례. 같은 짝을 가르는 열쇠다. */
  i: number;
  /** ㄱ자 경로의 꺾이는 점들. */
  points: Point[];
  /** 화살촉이 앞을 보는 쪽. */
  heading: "right" | "left";
  /** `trigger` 글 상자의 왼쪽 위. */
  label: Point;
  /** 글 상자 높이. 꼬리표를 켜면 커진다. */
  labelH: number;
  /**
   * 글이 겹치는지 함께 볼 무리. **열과 열 사이의 띠 하나에 무리 하나다.**
   * 한 띠에는 앞으로 가는 선의 글과 되돌아가는 선의 글이 함께 들어오고 상자
   * 너비가 268이라 x가 조금만 어긋나도 서로 덮는다. 세로 길마다 가르면 글이
   * 포개진다. 지도 바깥으로 도는 선도 한 무리로 본다.
   */
  band: string;
  /** 묶음 테두리를 넘는 선이면 그 방향. */
  crossing: "out" | "in" | null;
}

interface LayoutResult {
  pos: Map<string, Point>;
  draws: EdgeDraw[];
  /** 고른 묶음에 속한 화면. */
  members: Set<string>;
  /** 묶음 테두리. 속한 카드가 없으면 null이다. */
  group: { x: number; y: number; w: number; h: number } | null;
  width: number;
  height: number;
}

/** 같은 짝을 가르는 열쇠. **방향을 가리지 않는다** — 오가는 선이 겹치기 때문이다. */
function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function layout(
  nodes: ScreenNodeData[],
  edges: ScreenMapEdge[],
  highlightGroupId: string | null,
  showBoundaryTags: boolean,
): LayoutResult {
  const ids = nodes.map((n) => n.id);
  const known = new Set(ids);

  // 1) 너비 우선으로 깊이를 잰다. 뿌리가 없으면 받은 차례의 첫 줄부터 본다.
  const out = new Map<string, string[]>();
  const indeg = new Map<string, number>(ids.map((id) => [id, 0]));
  for (const e of edges) {
    if (!known.has(e.from) || !known.has(e.to) || e.from === e.to) continue;
    out.set(e.from, [...(out.get(e.from) ?? []), e.to]);
    indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1);
  }

  const rank = new Map<string, number>();
  const queue: string[] = [];
  const seed = (id: string) => {
    if (rank.has(id)) return;
    rank.set(id, 0);
    queue.push(id);
  };
  const roots = ids.filter((id) => (indeg.get(id) ?? 0) === 0);
  roots.forEach(seed);
  if (roots.length === 0 && ids.length > 0) seed(ids[0]);

  let head = 0;
  while (rank.size < ids.length || head < queue.length) {
    if (head >= queue.length) {
      // 어느 시작점에서도 닿지 못한 화면이 남았다. 받은 차례의 다음 줄을
      // 새 시작점으로 삼는다. 화면을 빼거나 맨 끝 열로 밀지 않는다.
      const next = ids.find((id) => !rank.has(id));
      if (next === undefined) break;
      seed(next);
    }
    const id = queue[head++];
    const d = rank.get(id) ?? 0;
    for (const to of out.get(id) ?? []) {
      if (!rank.has(to)) {
        rank.set(to, d + 1);
        queue.push(to);
      }
    }
  }

  // 2) 열에 담는다. 열 안의 차례는 받은 차례 그대로다(POL-009).
  const columns = new Map<number, string[]>();
  for (const id of ids) {
    const d = rank.get(id) ?? 0;
    columns.set(d, [...(columns.get(d) ?? []), id]);
  }
  const ranks = [...columns.keys()];
  const maxRank = Math.max(0, ...ranks);
  const colHeight = (d: number) => {
    const n = (columns.get(d) ?? []).length;
    return n > 0 ? n * NODE_H + (n - 1) * ROW_GAP : 0;
  };
  const tallest = Math.max(NODE_H, ...ranks.map(colHeight));

  // 3) 자리. 열마다 세로로 가운데를 맞춘다.
  const pos = new Map<string, Point>();
  const orderIn = new Map<string, number>();
  for (const d of ranks) {
    const members = columns.get(d) ?? [];
    const top = PAD + Math.round((tallest - colHeight(d)) / 2);
    members.forEach((id, i) => {
      orderIn.set(id, i);
      pos.set(id, { x: PAD + d * (NODE_W + COL_GAP), y: top + i * (NODE_H + ROW_GAP) });
    });
  }
  const contentRight = PAD + maxRank * (NODE_W + COL_GAP) + NODE_W;

  // 4) 고른 묶음. 속한 카드를 감싸는 테두리를 낸다.
  const members = new Set(
    highlightGroupId ? ids.filter((id) => nodes.find((n) => n.id === id)?.unitId === highlightGroupId) : [],
  );
  let group: LayoutResult["group"] = null;
  if (members.size > 0) {
    const boxes = [...members].map((id) => pos.get(id)!).filter(Boolean);
    const left = Math.min(...boxes.map((p) => p.x));
    const top = Math.min(...boxes.map((p) => p.y));
    const right = Math.max(...boxes.map((p) => p.x + NODE_W));
    const bottom = Math.max(...boxes.map((p) => p.y + NODE_H));
    group = {
      x: left - GROUP_PAD,
      y: top - GROUP_TOP,
      w: right - left + GROUP_PAD * 2,
      h: bottom - top + GROUP_TOP + GROUP_PAD,
    };
  }

  // 5) 선. **`edges`를 그대로 돈다.** 같은 짝을 묶지 않는다.
  const pairCount = new Map<string, number>();
  for (const e of edges) {
    if (e.broken || !known.has(e.from) || !known.has(e.to)) continue;
    const k = pairKey(e.from, e.to);
    pairCount.set(k, (pairCount.get(k) ?? 0) + 1);
  }
  const pairSeen = new Map<string, number>();
  let sameRankSeen = 0;

  const draws: EdgeDraw[] = [];
  edges.forEach((e, i) => {
    // 예외 7번. 대상이 `items`에 없으면 선을 긋지 않는다. 출발 카드의
    // 끊긴 표시는 Base/ScreenNode가 맡는다.
    if (e.broken) return;
    const a = pos.get(e.from);
    const b = pos.get(e.to);
    if (!a || !b) return;

    const k = pairKey(e.from, e.to);
    const dup = pairSeen.get(k) ?? 0;
    pairSeen.set(k, dup + 1);
    const count = pairCount.get(k) ?? 1;
    // 같은 짝의 선을 세로로 벌린다. 가운데를 기준으로 고르게 나눈다.
    const spread = Math.round((dup - (count - 1) / 2) * PAIR_SPREAD);

    const y1 = a.y + NODE_H / 2 + spread;
    const y2 = b.y + NODE_H / 2 + spread;
    const rf = rank.get(e.from) ?? 0;
    const rt = rank.get(e.to) ?? 0;

    let points: Point[];
    let heading: EdgeDraw["heading"];
    let label: Point;
    let band: string;
    const labelH = LABEL_H;

    if (rt > rf) {
      // 앞으로 가는 선. 출발 열 오른쪽의 세로 길을 탄다.
      const lane = a.x + NODE_W + LANE + (orderIn.get(e.from) ?? 0) * LANE_STEP + dup * LANE_STEP;
      points = [
        { x: a.x + NODE_W, y: y1 },
        { x: lane, y: y1 },
        { x: lane, y: y2 },
        { x: b.x, y: y2 },
      ];
      heading = "right";
      label = { x: lane + LABEL_INSET, y: y2 - LABEL_LIFT - labelH };
      // 띠는 출발 열과 그다음 열 사이다.
      band = `band:${rf}`;
    } else if (rt < rf) {
      // 되돌아가는 선. 출발 열 왼쪽의 세로 길을 타고 대상의 오른쪽으로 든다.
      const lane = a.x - LANE - (orderIn.get(e.from) ?? 0) * LANE_STEP - dup * LANE_STEP;
      points = [
        { x: a.x, y: y1 },
        { x: lane, y: y1 },
        { x: lane, y: y2 },
        { x: b.x + NODE_W, y: y2 },
      ];
      heading = "left";
      // **글을 세로 길 왼쪽이 아니라 도착 카드 옆에 붙인다.** 길 왼쪽에 두면
      // 긴 `trigger`가 왼쪽 열의 카드를 덮는다(길에서 268을 왼쪽으로 재면
      // 카드 안까지 들어간다). 화살촉이 닿는 자리 옆이라 읽기도 낫다.
      label = { x: b.x + NODE_W + LABEL_INSET, y: y2 - LABEL_LIFT - labelH };
      // 글이 놓인 띠는 **도착 열의 오른쪽**이다. 거기서 앞으로 가는 선의 글과
      // 한 무리로 겹침을 본다.
      band = `band:${rt}`;
    } else {
      // 같은 열끼리. 지도 오른쪽 바깥으로 돌린다(시안의 SCR-003 → SCR-008).
      const lane = contentRight + BACK_DETOUR + sameRankSeen * BACK_STEP;
      sameRankSeen += 1;
      points = [
        { x: a.x + NODE_W, y: y1 },
        { x: lane, y: y1 },
        { x: lane, y: y2 },
        { x: b.x + NODE_W, y: y2 },
      ];
      heading = "left";
      label = { x: lane + LABEL_INSET, y: (y1 + y2) / 2 - labelH / 2 };
      band = "detour";
    }

    // 묶음 테두리를 넘는 선인가. 받은 값만으로 가린다.
    let crossing: EdgeDraw["crossing"] = null;
    if (showBoundaryTags && members.size > 0) {
      const inFrom = members.has(e.from);
      const inTo = members.has(e.to);
      if (inFrom && !inTo) crossing = "out";
      else if (!inFrom && inTo) crossing = "in";
    }

    draws.push({
      i,
      points,
      heading,
      label,
      labelH: crossing ? labelH + TAG_H : labelH,
      band,
      crossing,
    });
  });

  // 6) 글이 겹치지 않게 같은 무리끼리 모아 아래로 민다. 차례는 정해져 있다.
  const bands = new Map<string, EdgeDraw[]>();
  for (const d of draws) bands.set(d.band, [...(bands.get(d.band) ?? []), d]);
  for (const list of bands.values()) {
    list.sort((p, q) => p.label.y - q.label.y || p.i - q.i);
    let cursor = -Infinity;
    for (const d of list) {
      const y = Math.round(Math.max(cursor, d.label.y));
      d.label = { x: d.label.x, y };
      cursor = y + d.labelH + LABEL_GAP;
    }
  }

  const rights = [
    contentRight,
    ...draws.flatMap((d) => d.points.map((p) => p.x)),
    ...draws.map((d) => d.label.x + LABEL_W),
    ...(group ? [group.x + group.w] : []),
  ];
  const bottoms = [
    PAD + tallest,
    ...draws.flatMap((d) => d.points.map((p) => p.y)),
    ...draws.map((d) => d.label.y + d.labelH),
    ...(group ? [group.y + group.h] : []),
  ];

  return {
    pos,
    draws,
    members,
    group,
    width: Math.max(...rights) + PAD,
    height: Math.max(...bottoms) + PAD,
  };
}

/** ㄱ자 경로를 SVG path로 적는다. */
function toPath(points: Point[]): string {
  return points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
}

/** 화살촉. 시안처럼 채운 세모가 아니라 가는 선 둘이다. */
function toArrow(tip: Point, heading: "right" | "left"): string {
  const dx = heading === "right" ? -ARROW_X : ARROW_X;
  return `M ${tip.x + dx} ${tip.y - ARROW_Y} L ${tip.x} ${tip.y} L ${tip.x + dx} ${tip.y + ARROW_Y}`;
}

export function ScreenMap({
  nodes = [],
  edges = [],
  selectedNodeId = null,
  onSelectNode,
  highlightGroupId = null,
  emptyMessage = "비어 있음",
  highlightGroupTitle = null,
  showBoundaryTags = false,
  emptyDescription = EMPTY_DESCRIPTION,
  errorKind = null,
  errorPath = null,
}: ScreenMapProps) {
  const { pos, draws, members, group, width, height } = useMemo(
    () => layout(nodes, edges, highlightGroupId, showBoundaryTags),
    [nodes, edges, highlightGroupId, showBoundaryTags],
  );

  // 읽기 실패면 블록의 자리에 그 한 줄만 둔다(Base/ReadError). 값은 렌더러가 세운다.
  if (errorKind || errorPath) return <ReadError errorKind={errorKind} errorPath={errorPath} />;

  // 예외 5·8번. 그릴 것이 없으면 까닭만 적고 다른 화면으로 가지 않는다.
  if (nodes.length === 0) {
    return (
      <div className={styles.canvas}>
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>{emptyMessage}</p>
          <p className={styles.emptyText}>{emptyDescription}</p>
        </div>
      </div>
    );
  }

  const byIndex = new Map(draws.map((d) => [d.i, d]));

  return (
    <div className={styles.canvas}>
      <div className={styles.inner} style={{ width, height }}>
        {/* 묶음 테두리. 강조는 보기만 달라지는 것이고 카드도 선도 빼지 않는다. */}
        {group && highlightGroupId && (
          <div
            className={styles.group}
            data-group-box={highlightGroupId}
            style={{ left: group.x, top: group.y, width: group.w, height: group.h }}
          >
            <span
              className={styles.groupLabel}
              style={{ left: GROUP_LABEL_X, top: GROUP_LABEL_Y }}
            >
              {[highlightGroupId, highlightGroupTitle].filter(Boolean).join(" ")}
            </span>
          </div>
        )}

        {/* 선. 예외 6번대로 이동이 없으면 아무것도 그리지 않는다. */}
        <svg className={styles.edges} width={width} height={height} aria-hidden="true">
          {draws.map((d) => {
            const e = edges[d.i];
            const tip = d.points[d.points.length - 1];
            return (
              <g key={d.i} data-edge={`${e.from}→${e.to}`} data-edge-index={d.i}>
                <path className={styles.edge} d={toPath(d.points)} />
                <path className={styles.edge} d={toArrow(tip, d.heading)} />
              </g>
            );
          })}
        </svg>

        {/* `trigger` 문구. 선에 붙지만 누르는 자리가 아니다. */}
        {edges.map((e, i) => {
          const d = byIndex.get(i);
          if (!d || !e.trigger) return null;
          return (
            <span
              key={`t${i}`}
              className={styles.label}
              data-edge-label={`${e.from}→${e.to}`}
              data-edge-label-index={i}
              style={{ left: d.label.x, top: d.label.y, width: LABEL_W, height: d.labelH }}
            >
              {d.crossing && highlightGroupId && (
                <BoundaryTag
                  unitId={highlightGroupId}
                  refId={d.crossing === "out" ? e.to : e.from}
                  direction={d.crossing}
                />
              )}
              <span className={styles.labelText}>{e.trigger}</span>
            </span>
          );
        })}

        {/* 카드. 받은 차례 그대로다. */}
        {nodes.map((n) => {
          const p = pos.get(n.id);
          if (!p) return null;
          return (
            <div
              key={n.id}
              className={styles.node}
              style={{ left: p.x, top: p.y, width: NODE_W, height: NODE_H }}
            >
              <ScreenNode
                node={n}
                selected={n.id === selectedNodeId}
                highlighted={members.has(n.id)}
                onSelect={onSelectNode ? () => onSelectNode(n.id) : undefined}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
