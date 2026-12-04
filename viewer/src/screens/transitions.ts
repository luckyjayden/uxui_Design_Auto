import { screen, screenIds, type Area } from "../data/load";
import {
  ALL_SCOPE,
  STAGES,
  buildState,
  docMissing,
  firstRuleOf,
  firstStageOf,
  linkReason,
  screenLinksFor,
  waitingDocOf,
  type UiState,
} from "../data/screenState";
import { hasStoryboard } from "../data/areaExtras";
import { LINK_UNAVAILABLE } from "../base/notices";
import {
  EXPORT_STATE,
  exportFlowPng,
  exportStoryboardPptx,
  type ExportResult,
} from "../render/exporter";

/* 화면 사이의 이동을 라우팅으로 거는 자리다. 파이프라인 v2의 08이 맡는다.
 *
 * **길은 `ia.json`이 정한다.** 여기서 길을 새로 내지 않는다. `HOPS`가 그
 * `transitions`를 그대로 옮긴 표이고, 같은 폴더의 시험이 저장소의 것과
 * 글자까지 맞대어 본다. 저장소에 없는 길이 표에 있으면 시험이 깨진다.
 *
 * 한 화면에서 같은 곳으로 가는 줄이 둘이면 **두 길이다.** `trigger`가 다르면
 * 누르는 자리가 다르다는 뜻이고 둘 다 걸려야 한다(SCR-006 → SCR-002가 그렇다).
 *
 * 블록은 고치지 않는다. 블록이 이미 내놓은 콜백 자리(`onBack`, `onSelect`,
 * `onAction`, `links`)에 옮겨 가는 일을 끼워 넣을 뿐이다.
 *
 * **같은 화면 안의 핸들러도 여기서 건다**(2026-12-04 사람 결정). 화면설계서의 인터랙션이
 * `set`으로 state 키를 바꾸라고 적었는데 화면 파일 `props`에 그 핸들러 자리가 없는 것들
 * — 검색(`onSearch`), 펼침(`onExpand`), 수치 고르기(`onSelect`), 내보내기
 * (`onPrimaryAction`·`onRetry`) — 은 화면설계서를 고치지 않고 08이 여기서 채운다.
 * 그 목록이 `DECIDED_HANDLERS`이고 시험이 이 밖의 이름을 막는다. */

/* ---------------------------------------------------------------- 주소 */

/** 그 화면의 주소. 뷰어의 입구(SCR-001)만 화면 ID가 주소에 없다. */
export function pathTo(projectId: string, screenId: string): string {
  return screenId === "SCR-001" ? `/${projectId}` : `/${projectId}/${screenId}`;
}

/* ---------------------------------------------------------------- 길의 표 */

/** 걸어 둔 길 하나. `ia.json`의 한 줄에 '어디를 누르는가'를 더한 것이다. */
export interface Hop {
  from: string;
  to: string;
  /** `ia.json`에 적힌 그대로. */
  trigger: string;
  /** 그 방아쇠가 달린 영역. */
  area: string;
  /** 그 영역의 어느 prop이 방아쇠인가. */
  prop: string;
}

export const HOPS: Hop[] = [
  { from: "SCR-001", to: "SCR-002", trigger: "프로젝트 카드를 누른다",
    area: "SCR-001-A02", prop: "onSelect" },

  { from: "SCR-002", to: "SCR-001", trigger: "상단의 프로젝트 이름을 눌러 목록으로 돌아간다",
    area: "SCR-002-A01", prop: "onBack" },
  { from: "SCR-002", to: "SCR-003", trigger: "요구사항·정책·정보 구조도 같은 문서 단계 카드의 '문서 보기'를 누른다",
    area: "SCR-002-A05", prop: "links" },
  { from: "SCR-002", to: "SCR-004", trigger: "플로우 단계 카드를 누른다",
    area: "SCR-002-A05", prop: "links" },
  { from: "SCR-002", to: "SCR-005", trigger: "화면설계서 단계 카드를 누른다",
    area: "SCR-002-A05", prop: "links" },
  { from: "SCR-002", to: "SCR-006", trigger: "검증 단계 카드를 누른다",
    area: "SCR-002-A05", prop: "links" },
  { from: "SCR-002", to: "SCR-007", trigger: "변경 영향 알림을 누른다",
    area: "SCR-002-A07", prop: "onAction" },
  // POL-022의 '목록 → 지도' 한 쌍 가운데 하나다. 정보 구조도 단계 카드에만 선다.
  { from: "SCR-002", to: "SCR-008", trigger: "정보 구조도 단계 카드의 '구조로 보기'를 누른다",
    area: "SCR-002-A05", prop: "links" },

  { from: "SCR-003", to: "SCR-004", trigger: "참조 패널의 유저 플로우·워크 플로우 항목을 누른다",
    area: "SCR-003-A04", prop: "onSelect" },
  { from: "SCR-003", to: "SCR-005", trigger: "참조 패널의 화면(SCR) 항목을 누른다",
    area: "SCR-003-A04", prop: "onSelect" },
  { from: "SCR-003", to: "SCR-002", trigger: "헤더의 뒤로가기를 눌러 진행 현황으로 돌아간다",
    area: "SCR-003-A01", prop: "onBack" },
  // POL-022의 다른 한 쌍. 짝이 되는 '지도 → 목록'이 SCR-008-A04의 '항목으로 읽기'다.
  { from: "SCR-003", to: "SCR-008", trigger: "정보 구조도 탭에서 '구조로 보기'를 누른다",
    area: "SCR-003-A02", prop: "onTabAction" },

  { from: "SCR-004", to: "SCR-003", trigger: "분기에 걸린 정책 ID를 누른다",
    area: "SCR-004-A04", prop: "onSelect" },
  { from: "SCR-004", to: "SCR-002", trigger: "헤더의 뒤로가기를 눌러 진행 현황으로 돌아간다",
    area: "SCR-004-A01", prop: "onBack" },

  { from: "SCR-005", to: "SCR-003", trigger: "영역에 걸린 정책·요구사항 ID를 누른다",
    area: "SCR-005-A05", prop: "onSelect" },
  { from: "SCR-005", to: "SCR-002", trigger: "헤더의 뒤로가기를 눌러 진행 현황으로 돌아간다",
    area: "SCR-005-A01", prop: "onBack" },

  { from: "SCR-006", to: "SCR-003", trigger: "실패 항목의 문서 항목 ID를 누른다",
    area: "SCR-006-A05", prop: "onSelect" },
  { from: "SCR-006", to: "SCR-005", trigger: "실패 항목의 화면 ID를 누른다",
    area: "SCR-006-A05", prop: "onSelect" },
  { from: "SCR-006", to: "SCR-007", trigger: "변경 영향 보기를 누른다",
    area: "SCR-006-A08", prop: "onAction" },
  // 같은 곳으로 가지만 누르는 자리가 다른 두 길이다. 아래는 빈 상태(A07)가
  // 돌려보내는 길이고 그다음은 사람이 머리를 눌러 떠나는 길이다(UF-025 / UF-042).
  { from: "SCR-006", to: "SCR-002", trigger: "검증 결과가 없어 진행 현황으로 돌아간다",
    area: "SCR-006-A07", prop: "onAction" },
  { from: "SCR-006", to: "SCR-002", trigger: "헤더의 뒤로가기를 눌러 진행 현황으로 돌아간다",
    area: "SCR-006-A01", prop: "onBack" },

  { from: "SCR-007", to: "SCR-003", trigger: "영향받는 항목의 ID를 누른다",
    area: "SCR-007-A04", prop: "onSelect" },
  { from: "SCR-007", to: "SCR-002", trigger: "헤더의 뒤로가기를 눌러 진행 현황으로 돌아간다",
    area: "SCR-007-A01", prop: "onBack" },

  // 지도에서 나가는 길 넷. 카드의 링크 둘은 같은 prop(`links`)에 함께 달린다.
  { from: "SCR-008", to: "SCR-005", trigger: "화면 카드의 '화면설계서 보기'를 누른다",
    area: "SCR-008-A04", prop: "links" },
  { from: "SCR-008", to: "SCR-004", trigger: "작업 단위 묶음의 '이 묶음의 유저 플로우 보기'를 누른다",
    area: "SCR-008-A06", prop: "onOpenFlow" },
  { from: "SCR-008", to: "SCR-003", trigger: "화면 카드의 '항목으로 읽기'를 누른다",
    area: "SCR-008-A04", prop: "links" },
  { from: "SCR-008", to: "SCR-002", trigger: "헤더의 뒤로가기를 눌러 진행 현황으로 돌아간다",
    area: "SCR-008-A01", prop: "onBack" },
];

/* ---------------------------------------------------------------- ID로 갈 곳 */

const DOC_CODES = ["REQ", "POL", "UF", "WF", "IA", "SB", "QA"];

/** 문서 코드 → 그 문서를 읽는 화면. SCR-002-A05의 디스크립션 2번이 정한 것이다. */
const SCREEN_OF_DOC: Record<string, string> = {
  REQ: "SCR-003",
  POL: "SCR-003",
  IA: "SCR-003",
  UF: "SCR-004",
  WF: "SCR-004",
  SB: "SCR-005",
  QA: "SCR-006",
};

/** 항목 ID나 문서 코드에서 문서 코드를 읽어 낸다. 아니면 null. */
export function docCodeOf(id: string): string | null {
  if (DOC_CODES.includes(id)) return id;
  const head = /^([A-Z]+)-/.exec(id);
  return head && DOC_CODES.includes(head[1]) ? head[1] : null;
}

/** 어떤 ID를 눌렀을 때 갈 곳과 들고 갈 것. 갈 곳이 없으면 null이다(POL-011). */
export function targetOf(id: string): { to: string; carry: UiState } | null {
  // 화면과 화면 영역. `SCR-005-A03`이면 그 영역을 고른 채로 연다.
  if (id.startsWith("SCR-")) {
    return {
      to: "SCR-005",
      carry: { screenId: id.slice(0, 7), selectedAreaId: id.length > 7 ? id : null },
    };
  }
  // 작업 단위는 화면설계서 뷰어로 보낸다. 작업 단위 하나를 여는 화면은 없다.
  if (id.startsWith("WU-")) return { to: "SCR-005", carry: {} };

  const code = docCodeOf(id);
  if (!code) return null;
  const to = SCREEN_OF_DOC[code];
  // 항목이 아니라 문서 코드 자체면(검증의 targets가 그렇다) 문서만 연다.
  const whole = id === code;

  if (to === "SCR-003") {
    return { to, carry: whole ? { docCode: code } : { docCode: code, selectedItemId: id } };
  }
  if (to === "SCR-004") {
    return {
      to,
      carry: { flowKind: code === "UF" ? "user" : "work", selectedNodeId: whole ? null : id },
    };
  }
  if (to === "SCR-006") {
    return { to, carry: whole ? {} : { selectedRuleId: id } };
  }
  return { to, carry: {} };
}

/* ---------------------------------------------------------------- 거는 자리 */

/** 지금 보고 있는 화면이 옮겨 갈 때 쓰는 것들. */
export interface NavContext {
  projectId: string;
  screenId: string;
  /** 사람이 고른 것. '문서 보기'가 어느 단계의 것인지 여기서 본다. */
  ui: UiState;
  /** 다른 화면으로 간다. `carry`는 닿는 화면이 처음부터 들고 있을 값이다. */
  go: (to: string, carry?: UiState, projectId?: string) => void;
  /** 같은 화면 안에서 고른 것을 바꾼다. */
  set: (patch: UiState) => void;
}

/** ID를 따라간다. 갈 곳이 지금 화면이면 떠나지 않고 고른 것만 바꾼다.
 *
 * 문서 보기(SCR-003) 안에서 옮겨 가면 옮겨 온 자취를 `visitedTrail`에 쌓는다(SCR-003-A04
 * 인터랙션 '참조를 따라 항목을 옮긴다'). 화면 상태에만 있고 떠나면 버린다(WF-028). */
function follow(c: NavContext, id: string) {
  const t = targetOf(id);
  if (!t) return; // 갈 곳을 만들어 내지 않는다
  if (t.to === c.screenId) {
    const trail =
      c.screenId === "SCR-003" ? { visitedTrail: [...(c.ui.visitedTrail ?? []), id] } : {};
    c.set({ ...t.carry, ...trail });
    return;
  }
  c.go(t.to, t.carry);
}

/** 지도로 그릴 것이 있는가. `ia.json`이 아직 없으면 '구조로 보기'를 누를 수 없다.
 *
 * 없는 길을 만들어 내지 않는다(POL-004). 지도를 열어 빈 화면을 보이지 않는다. */
function hasMap(c: NavContext): boolean {
  return screenIds(c.projectId).length > 0;
}

/** 링크 한 줄. 안쪽 길은 `internal`이고, 누를 수 없으면 `onClick`(안쪽)·주소(바깥)가 없다.
 *  그 까닭이 `disabledMessage`다(BRQ-0004 0.2.0, base/notices.ts). */
interface InnerLink {
  label: string;
  internal?: true;
  onClick?: () => void;
  disabledMessage?: string;
}

/** SCR-002-A05의 '문서 보기'. 어느 화면으로 갈지는 그 단계의 문서 코드가 정한다.
 *
 * 정보 구조도 단계에만 '구조로 보기'(SCR-008)가 하나 더 붙는다. 같은 산출물을
 * 다르게 보는 두 갈래라 한 카드에 나란히 둔다(POL-022, UF-011의 여섯째 갈래). */
function docLink(c: NavContext): InnerLink[] {
  const stage = STAGES.find((s) => s.id === c.ui.selectedStage);
  const code = stage?.docs[0];
  // 고른 단계가 없거나 읽을 문서가 없는 단계(프로젝트 정의서)면 링크를 두지 않는다.
  if (!code) return [];
  const to = SCREEN_OF_DOC[code];
  const carry: UiState =
    to === "SCR-003"
      ? { docCode: code }
      : to === "SCR-004"
        ? { flowKind: code === "UF" ? "user" : "work" }
        : {};
  // 고른 단계의 파일이 아직 없으면 '문서 보기'를 누를 수 없다(A05 예외).
  const absent = stage!.docs.every((d) => docMissing(c.projectId, d));
  const links: InnerLink[] = [
    {
      label: "문서 보기",
      internal: true,
      onClick: absent ? undefined : () => c.go(to, carry),
      disabledMessage: absent ? LINK_UNAVAILABLE.notCreated : undefined,
    },
  ];
  // 다른 여섯 단계의 카드에서는 이 행동을 보이지 않는다.
  if (stage?.id === "ia") {
    links.push({
      label: "구조로 보기",
      internal: true,
      onClick: hasMap(c) ? () => c.go("SCR-008") : undefined,
      // `ia.json`이 아직 없으면 누를 수 없고 '아직 만들어지지 않았습니다'(A05 예외).
      disabledMessage: hasMap(c) ? undefined : LINK_UNAVAILABLE.notCreated,
    });
  }
  /* 바깥 길 둘. 고치는 자리는 GitHub의 PR, 실행·수정 요청은 세션이다(디스크립션 5번).
   * 저장소에 주소가 없어 둘 다 비활성이고 까닭만 가른다(POL-004). */
  const doc = waitingDocOf(c.projectId, stage!.id);
  links.push(
    { label: "PR 보기", disabledMessage: linkReason(c.projectId, doc) },
    { label: "실행·수정 요청", disabledMessage: LINK_UNAVAILABLE.noLink },
  );
  return links;
}

/** SCR-008-A04의 나가는 길 둘. 목록은 `screenState`가 만들고 여기서 누를 수 있게 한다.
 *
 * '항목으로 읽기'가 POL-022의 '지도 → 목록'이고 짝이 되는 '목록 → 지도'가
 * SCR-003-A02의 '구조로 보기'다. */
function mapCardLinks(c: NavContext): InnerLink[] {
  return screenLinksFor(c.projectId, c.ui.selectedScreenId ?? null).map((l) => ({
    label: l.label,
    internal: true as const,
    // 화면 파일이 없는 길은 누를 수 없다. 없는 화면을 그려 내지 않는다.
    onClick: l.disabled ? undefined : () => c.go(l.to, l.carry),
    // 그 까닭은 '아직 만들어지지 않았습니다'(A04 예외). 카드의 곁줄이 아니라 링크 자리에 선다.
    disabledMessage: l.disabled ? (l.reason ?? LINK_UNAVAILABLE.notCreated) : undefined,
  }));
}

/* ---------------------------------------------------------------- 내보내기 */

/** 내보내기를 돌린다. '내보내는 중'으로 두었다가 결과 셋 가운데 하나로 바꾼다(WF-018·WF-023).
 *  돌고 있는 동안 다시 누르면 무시한다. 결과는 같은 화면의 `exportState`다. */
function runExport(c: NavContext, job: () => Promise<ExportResult>) {
  if (c.ui.exportState === EXPORT_STATE.running) return;
  c.set({ exportState: EXPORT_STATE.running });
  void job().then(
    (result) => c.set({ exportState: result }),
    () => c.set({ exportState: EXPORT_STATE.failed }),
  );
}

function pngJob(c: NavContext) {
  const scope = c.ui.scopeId ?? ALL_SCOPE;
  return () => exportFlowPng(c.projectId, scope);
}

function pptxJob(c: NavContext) {
  return () => exportStoryboardPptx(c.projectId);
}

/** 내보내기 단추에 넘길 둘. 내보낼 것이 없으면 누르는 자리를 두지 않는다(A05 예외). */
function exportButton(c: NavContext, ready: boolean, job: () => Promise<ExportResult>) {
  return {
    onPrimaryAction: ready ? () => runExport(c, job) : undefined,
    loading: c.ui.exportState === EXPORT_STATE.running,
  };
}

/** SCR-004-A05 — 다이어그램이 비어 있으면 내보내기를 누를 수 없다. */
function flowReady(c: NavContext): boolean {
  return (buildState(c.projectId, "SCR-004", c.ui).nodes as unknown[]).length > 0;
}

/** 그 블록을 쓴 첫 영역. SCR-005-A06의 줄을 누르면 그 영역을 고른다(A06 인터랙션). */
function firstAreaUsing(c: NavContext, blockId: string): string | null {
  const sid = c.ui.screenId ?? (buildState(c.projectId, "SCR-005", c.ui).screenId as string | null);
  const areas = sid ? (screen(c.projectId, sid)?.areas ?? []) : [];
  return areas.find((a) => a.block.id === blockId)?.id ?? null;
}

/** 그 수치에 든 첫 변경(SCR-007-A02 인터랙션). 판정이 든 변경이 없으면 null. */
function firstChangeOf(c: NavContext, metricId: string): string | null {
  const s = buildState(c.projectId, "SCR-007");
  const changes = (s.changes as { id: string }[]) ?? [];
  if (metricId === "changes") return changes[0]?.id ?? null;
  const verdict = metricId === "fix" ? "수정 필요" : metricId === "review" ? "검토 필요" : null;
  if (!verdict) return null;
  for (const ch of changes) {
    const one = buildState(c.projectId, "SCR-007", { selectedChangeId: ch.id });
    const group = (verdict === "수정 필요" ? one.needsFix : one.needsReview) as {
      items: unknown[];
    };
    if (group.items.length > 0) return ch.id;
  }
  return null;
}

/** 화면설계서 `props`에 없지만 2026-12-04 결정으로 08이 채우는 핸들러.
 *  영역마다 이 이름 밖의 것을 WIRING이 덧씌우면 시험이 막는다. */
export const DECIDED_HANDLERS: Record<string, string[]> = {
  "SCR-001-A01": ["onSearch"],
  "SCR-002-A03": ["onSelect"],
  "SCR-002-A04": ["onExpand"],
  "SCR-004-A05": ["onPrimaryAction", "loading"],
  "SCR-005-A07": ["onPrimaryAction", "loading"],
  "SCR-006-A02": ["onSelect"],
  "SCR-007-A02": ["onSelect"],
};

/** 영역 ID → 그 영역에 덧씌울 props. 여기에 없는 영역은 아무것도 덧씌우지 않는다. */
const WIRING: Record<string, (c: NavContext) => Record<string, unknown>> = {
  // 검색어를 입력하면 keyword가 바뀌고 A02가 이미 읽어 둔 목록을 이름으로 거른다(A01 인터랙션).
  "SCR-001-A01": (c) => ({ onSearch: (keyword: string) => c.set({ keyword }) }),
  "SCR-001-A02": (c) => ({
    // 카드의 프로젝트가 곧 다음 주소의 프로젝트다.
    onSelect: (id: string) => {
      c.set({ selectedProjectId: id });
      c.go("SCR-002", {}, id);
    },
  }),

  "SCR-002-A01": (c) => ({ onBack: () => c.go("SCR-001") }),
  // 수치를 누르면 그 수치에 든 첫 단계를 골라 A05를 바꾼다(A03 인터랙션).
  "SCR-002-A03": (c) => ({
    onSelect: (metricId: string) => {
      const stage = firstStageOf(c.projectId, metricId);
      if (stage) c.set({ selectedStage: stage });
    },
  }),
  // 플로우·화면설계서 단계를 펼치고 접는다(A04 인터랙션 둘, RND-D3).
  "SCR-002-A04": (c) => ({ onExpand: (id: string | null) => c.set({ expandedStage: id }) }),
  "SCR-002-A05": (c) => ({ links: docLink(c) }),
  "SCR-002-A07": (c) => ({ onAction: () => c.go("SCR-007") }),

  "SCR-003-A01": (c) => ({ onBack: () => c.go("SCR-002") }),
  // 정보 구조도 탭이 활성일 때만 탭 띠에 '구조로 보기'가 선다. 다른 탭에서는
  // 글자도 핸들러도 비운다. 요구사항·정책서는 구조로 볼 것이 없다.
  // 탭을 바꾸면 고른 항목과 참조 패널은 비워진다(A02 인터랙션 1번).
  "SCR-003-A02": (c) => ({
    onTabChange: (docCode: string) => c.set({ docCode, selectedItemId: null }),
    tabAction: c.ui.docCode === "IA" ? "구조로 보기" : undefined,
    onTabAction:
      c.ui.docCode === "IA" && hasMap(c) ? () => c.go("SCR-008") : undefined,
  }),
  "SCR-003-A04": (c) => ({ onSelect: (id: string) => follow(c, id) }),

  "SCR-004-A01": (c) => ({ onBack: () => c.go("SCR-002") }),
  // 탭을 바꾸면 고른 노드와 A04는 비워지고 범위는 그대로 남는다(A02 인터랙션, R6).
  "SCR-004-A02": (c) => ({
    onTabChange: (flowKind: string) => c.set({ flowKind, selectedNodeId: null }),
  }),
  "SCR-004-A04": (c) => ({ onSelect: (id: string) => follow(c, id) }),
  // PNG 내보내기. 보고 있는 범위 그대로를 찍는다(A05 디스크립션 5번).
  "SCR-004-A05": (c) => exportButton(c, flowReady(c), pngJob(c)),
  // '다시 시도' — 블록이 onRetry('내보내는 중')을 부른다. 같은 다이어그램으로 다시 돌린다.
  "SCR-004-A07": (c) => ({ onRetry: () => runExport(c, pngJob(c)) }),

  "SCR-005-A01": (c) => ({ onBack: () => c.go("SCR-002") }),
  // 화면 탭을 바꾸면 고른 영역과 A04~A06이 비워지고 미리보기 state도 새 화면의 것이다.
  "SCR-005-A02": (c) => ({
    onTabChange: (screenId: string) =>
      c.set({ screenId, selectedAreaId: null, previewState: undefined }),
  }),
  "SCR-005-A05": (c) => ({ onSelect: (id: string) => follow(c, id) }),
  // 블록 줄을 누르면 화면을 옮기지 않고 그 블록을 쓴 영역을 고른다(A06 인터랙션).
  // 화면 파일의 `onSelect: "selectedAreaId"`가 블록 ID를 영역 자리에 넣는 것을 바로잡는다.
  "SCR-005-A06": (c) => ({
    onSelect: (blockId: string) => {
      const areaId = firstAreaUsing(c, blockId);
      if (areaId) c.set({ selectedAreaId: areaId });
    },
  }),
  // PPTX 내보내기. 내보내는 단위는 화면설계서 하나다(A07 디스크립션 1번).
  "SCR-005-A07": (c) => exportButton(c, hasStoryboard(c.projectId), pptxJob(c)),
  "SCR-005-A08": (c) => ({ onRetry: () => runExport(c, pptxJob(c)) }),

  "SCR-006-A01": (c) => ({ onBack: () => c.go("SCR-002") }),
  // 수치를 누르면 그 수치에 든 첫 규칙을 고른다(A02 인터랙션). A03이 그것을 따른다.
  "SCR-006-A02": (c) => ({
    onSelect: (metricId: string) => {
      const rule = firstRuleOf(c.projectId, metricId);
      if (rule) c.set({ selectedRuleId: rule });
    },
  }),
  "SCR-006-A05": (c) => ({ onSelect: (id: string) => follow(c, id) }),
  "SCR-006-A07": (c) => ({ onAction: () => c.go("SCR-002") }),
  "SCR-006-A08": (c) => ({ onAction: () => c.go("SCR-007") }),

  "SCR-007-A01": (c) => ({ onBack: () => c.go("SCR-002") }),
  // 수치를 누르면 그 판정이 든 첫 변경을 고른다(A02 인터랙션). A03이 그것을 따른다.
  "SCR-007-A02": (c) => ({
    onSelect: (metricId: string) => {
      const change = firstChangeOf(c, metricId);
      if (change) c.set({ selectedChangeId: change });
    },
  }),
  "SCR-007-A04": (c) => ({ onSelect: (id: string) => follow(c, id) }),

  "SCR-008-A01": (c) => ({ onBack: () => c.go("SCR-002") }),
  "SCR-008-A04": (c) => ({ links: mapCardLinks(c) }),
  // 받은 작업 단위를 그대로 보는 범위로 넘긴다. 뷰어가 범위를 다시 가르지
  // 않는다(WF-045). A08이 받는 값과 같은 `work_units`의 ID다.
  "SCR-008-A06": (c) => ({
    onOpenFlow: (unitId: string) => c.go("SCR-004", { scopeId: unitId, flowKind: "user" }),
  }),
};

/** 그 영역에 덧씌울 props. 걸린 길이 없으면 undefined. */
export function wire(area: Area, c: NavContext): Record<string, unknown> | undefined {
  return WIRING[area.id]?.(c);
}

/** 길이 걸린 영역 ID 전부. render.json을 사람이 대조할 때 쓴다. */
export function wiredAreas(): string[] {
  return Object.keys(WIRING).sort();
}
