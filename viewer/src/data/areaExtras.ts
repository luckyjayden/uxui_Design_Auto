import {
  docPath,
  items as docItems,
  read,
  readError,
  screen,
  screenFileIds,
  screenIds,
  screenPath,
  type DocCode,
  type ReadFailure,
} from "./load";
import {
  blockGroups,
  linkReason,
  rulesOf,
  stageMetrics,
  waitingDocOf,
  type UiState,
} from "./screenState";
import { LOST_SELECTION } from "../base/notices";
import { REF_GROUP_LABEL } from "../blocks/RefList/RefList";

/* 화면 파일의 `props` 바깥에서 08이 블록에 넘기는 값과, 상태에 따라 숨기는 영역.
 *
 * 화면 파일의 `props`는 resolveProps가 state로 푼다. 그것만으로는 서지 않는 것이
 * 둘 있다(구현 검증 0.3.0 8절).
 *
 *   1. 예외가 서는 자리 — 읽기 실패(`errorKind`·`errorPath`), 고른 것이 사라짐
 *      (`lostMessage`), 링크를 세우지 못한 까닭(`disabledMessage` 따위), 따로 세우는
 *      묶음(`asideGroups`). 07이 블록에 자리를 만들고(blocks.json 0.7.0의 note)
 *      "08이 넘긴다"고 적어 둔 prop들이다. 이름은 블록 그대로다(POL-026).
 *   2. 영역을 숨기는 일 — 빈 상태 일곱은 디스크립션이 '목록을 대신해 보인다. 둘이 같이
 *      보이는 경우는 없다'고 적는다. 내보내기 상태 줄은 '누르기 전에는 줄을 보이지 않는다'.
 *
 * **값은 저장소에서 읽은 것만 넣는다**(POL-004). 경로는 load.ts가 만든 것이고, 글은
 * 화면 파일 exceptions의 글자 그대로를 base/notices.ts·블록이 들고 있다.
 *
 * 숨긴 영역도 **자리는 지킨다.** 렌더러가 `<section hidden>`으로 세워 영역의 수와
 * 차례가 화면 파일과 같다(POL-014). 블록만 그리지 않는다.
 *
 * 핸들러(`on*`)는 여기서 만들지 않는다. 그것은 화면을 옮기거나 state를 바꾸는 일이라
 * `screens/transitions.ts`의 WIRING이 맡는다(2026-12-04 사람 결정). */

/** 이 파일이 블록에 넘길 수 있는 prop 이름. 시험이 이 밖의 이름을 막는다.
 *
 * 앞의 묶음은 07이 '08이 넘긴다'고 적은 제안 prop이고, 뒤의 묶음은 화면 파일이 이미
 * 적은 prop인데 **그 화면 파일의 예외가 값을 바꾸라고 정한 자리**다(SCR-001-A03 '검색
 * 결과가 없습니다', SCR-006-A06 'QA-07 줄이 없으면 「검증 결과가 없습니다」',
 * SCR-002-A03 RND-D1). */
export const EXTRA_PROPS = [
  "errorKind",
  "errorPath",
  "lostMessage",
  "disabledMessage",
  "actionDisabledMessage",
  "asideGroups",
  "others",
  "expanded",
  // 화면 파일의 props인데 예외가 값을 정한 자리
  "title",
  "description",
  "action",
  "emptyMessage",
  "metrics",
] as const;

export type AreaExtras = Record<string, Record<string, unknown>>;

export interface AreaPlan {
  /** 영역 ID → 덧씌울 props. */
  extras: AreaExtras;
  /** 숨길 영역. 자리는 지키고 블록만 그리지 않는다. */
  hidden: Set<string>;
}

type State = Record<string, unknown>;

/** 읽기 실패 하나를 블록의 두 prop으로. 없으면 아무것도 넘기지 않는다. */
function err(f: ReadFailure | null | undefined): Record<string, unknown> {
  return f ? { errorKind: f.kind, errorPath: f.path } : {};
}

function arr<T = unknown>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

/** 빈 상태가 목록을 대신하는 한 쌍. 비었거나 읽지 못하면 빈 상태가 서고 목록이 숨는다.
 *
 * **읽기 실패는 빈 상태 자리에 선다.** SCR-003-A05·SCR-004-A06·SCR-005-A09·SCR-008-A07의
 * 디스크립션이 '비어 있는 경우와 읽지 못한 경우를 문구로 구분한다'고 적어, 목록 자리를
 * 대신하는 빈 상태가 그 둘을 가른다(RND-D13). */
function swap(
  plan: AreaPlan,
  opts: { list: string[]; empty: string; isEmpty: boolean; failure?: ReadFailure | null },
) {
  const { list, empty, isEmpty, failure } = opts;
  if (isEmpty || failure) {
    for (const id of list) plan.hidden.add(id);
    plan.extras[empty] = { ...(plan.extras[empty] ?? {}), ...err(failure) };
  } else {
    plan.hidden.add(empty);
  }
}

function put(plan: AreaPlan, areaId: string, props: Record<string, unknown>) {
  plan.extras[areaId] = { ...(plan.extras[areaId] ?? {}), ...props };
}

/** 헤더(A01)가 맡을 파일 하나. `optional`은 readError의 것과 같다 — 없는 것이 빈 상태인 파일. */
export interface HeaderFile {
  path: string;
  optional?: boolean;
}

/** SCR-00x-A01 글로벌 헤더의 읽기 실패 (RND-D12 닫힘, 판단은 RND-D22).
 *
 * 헤더가 맡는 파일은 **그 화면 A01의 디스크립션이 이름을 댄 파일**이다 — 타이틀을 읽는
 * 곳과 '이 화면에서는 …을 읽은 시각을 보인다'의 파일. 적힌 차례로 보고 **첫 실패 하나**를
 * 넘긴다(헤더에 경로가 하나뿐이다).
 *
 * **넘기는 것은 `missing`뿐이다.** 예외 1번은 '파일을 읽지 못하면 그 자리에 「읽지
 * 못했습니다」와 파일 경로'이고, 예외 2번은 'JSON이 깨져 있으면 **그 문서의 항목 목록
 * 자리에만** 「읽을 수 없습니다」'다. 헤더는 항목 목록 자리가 아니므로 broken은 넘기지
 * 않는다. 깨진 것은 그 화면의 목록 자리(빈 상태·곁 영역)가 이미 보인다.
 *
 * 새로고침 실패('다시 읽지 못했습니다')는 블록 안의 상태라 여기서 세우지도 바꾸지도
 * 않는다. 실패가 없으면 아무것도 넘기지 않는다. */
function header(p: string, plan: AreaPlan, screenId: string, files: HeaderFile[]) {
  for (const f of files) {
    const failure = readError(p, f.path, f.optional);
    if (failure?.kind === "missing") {
      put(plan, `${screenId}-A01`, err(failure));
      return;
    }
  }
}

/* ---------------------------------------------------------------- 화면마다 */

/** 검색으로 이름을 거르는 규칙. BRQ-0001 ProjectCardList와 같아야 둘이 어긋나지 않는다. */
function matches(p: { id: string; name?: string }, keyword: string): boolean {
  const q = keyword.trim().toLowerCase();
  return !q || `${p.name ?? ""} ${p.id}`.toLowerCase().includes(q);
}

/** SCR-001-A03 예외 — 검색 결과가 없어 비면 제목을 바꾸고 다음 행동 대신 안내를 보인다. */
export const NO_SEARCH_RESULT = {
  title: "검색 결과가 없습니다",
  description: "검색어를 지우면 프로젝트 목록이 다시 보입니다.",
};

function scr001(p: string, ui: UiState, state: State, plan: AreaPlan) {
  const projects = arr<{ id: string; name?: string }>(state.projects);
  const shown = projects.filter((x) => matches(x, ui.keyword ?? ""));
  if (projects.length === 0) {
    plan.hidden.add("SCR-001-A02");
  } else if (shown.length === 0) {
    plan.hidden.add("SCR-001-A02");
    put(plan, "SCR-001-A03", { ...NO_SEARCH_RESULT, action: undefined });
  } else {
    plan.hidden.add("SCR-001-A03");
  }
  put(plan, "SCR-001-A04", { disabledMessage: linkReason(p, null) });
}

function scr002(p: string, ui: UiState, state: State, plan: AreaPlan) {
  const statusError = readError(p, "_meta/status.json");
  const waiting = arr<{ id: string; name: string; waiting?: boolean }>(state.stages).filter(
    (s) => s.waiting,
  );

  // A02 — 기다리는 일이 하나도 없으면 줄 자체를 보이지 않는다(디스크립션 3번).
  if (waiting.length === 0) plan.hidden.add("SCR-002-A02");
  const reason = (stageId: string) => linkReason(p, waitingDocOf(p, stageId));
  put(plan, "SCR-002-A02", {
    others: waiting.slice(1).map((s) => ({
      id: s.id,
      title: `${s.name}의 확인을 기다립니다`,
      actionLabel: "PR 열기",
      actionDisabledMessage: reason(s.id),
    })),
    expanded: ui.expandedNotice ?? false,
    actionDisabledMessage: waiting[0] ? reason(waiting[0].id) : undefined,
  });

  // A03 — 디스크립션이 정한 수치 셋. 화면 파일의 `metrics: "stages"`를 대신한다(RND-D1).
  put(plan, "SCR-002-A03", { metrics: stageMetrics(p), ...err(statusError) });
  put(plan, "SCR-002-A05", err(statusError));
  put(plan, "SCR-002-A07", err(readError(p, "_meta/changes.json", true)));
}

function scr003(p: string, ui: UiState, state: State, plan: AreaPlan) {
  const code = (ui.docCode ?? "REQ") as DocCode;
  const docError = code === "SB" ? null : readError(p, docPath(code));
  const list = arr<{ id: string }>(state.items);

  put(plan, "SCR-003-A02", err(readError(p, "_meta/status.json")));
  put(plan, "SCR-003-A03", err(docError));
  swap(plan, {
    list: ["SCR-003-A03"],
    empty: "SCR-003-A05",
    isEmpty: list.length === 0,
    failure: docError,
  });

  // A01 예외 — 다시 읽은 문서에 고른 항목의 ID가 없어지면 A04에 그 글을 보인다.
  const lost =
    !docError && ui.selectedItemId && !list.some((i) => i.id === ui.selectedItemId)
      ? LOST_SELECTION["SCR-003"]
      : null;
  put(plan, "SCR-003-A04", { ...err(docError), lostMessage: lost });
  put(plan, "SCR-003-A06", { disabledMessage: linkReason(p, code) });
}

function scr004(p: string, ui: UiState, state: State, plan: AreaPlan) {
  const kind = ui.flowKind ?? "user";
  const flowError = readError(p, docPath(kind === "user" ? "UF" : "WF"));
  const nodes = arr(state.nodes);

  put(plan, "SCR-004-A02", err(readError(p, "_meta/status.json")));
  put(plan, "SCR-004-A03", err(flowError));
  swap(plan, {
    list: ["SCR-004-A03"],
    empty: "SCR-004-A06",
    isEmpty: nodes.length === 0,
    failure: flowError,
  });

  const steps = docItems(p, kind === "user" ? "UF" : "WF");
  const lost =
    !flowError && ui.selectedNodeId && !steps.some((s) => s.id === ui.selectedNodeId)
      ? LOST_SELECTION["SCR-004"]
      : null;
  put(plan, "SCR-004-A04", { ...err(flowError), lostMessage: lost });

  // A05 — PNG 내보내기는 유저 플로우에만 있다. 워크 플로우 탭에서는 보이지 않는다.
  // A07 — 누르기 전('대기')에는 줄을 보이지 않는다(디스크립션 1번).
  if (kind !== "user") plan.hidden.add("SCR-004-A05");
  if (kind !== "user" || (ui.exportState ?? "대기") === "대기") plan.hidden.add("SCR-004-A07");
}

/** 내보낼 화면이 있는가. 화면설계서에 그릴 화면이 하나도 없으면 PPTX 내보내기를 숨긴다(POL-021). */
export function hasStoryboard(projectId: string): boolean {
  return screenFileIds(projectId).length > 0;
}

function scr005(p: string, ui: UiState, state: State, plan: AreaPlan) {
  const sid = (state.screenId as string | null) ?? null;
  const screenError = sid ? readError(p, screenPath(sid)) : null;
  const areas = arr<{ id: string; title: string; block: { id: string; version: string } }>(
    state.screenAreas,
  );

  // 탭 목록을 세울 것이 하나도 없을 때만 고르개 자리에 ia.json의 실패를 보인다.
  // 화면 파일이 있으면 그것으로 탭을 세우므로 고르개를 막지 않는다.
  if (screenIds(p).length === 0 && screenFileIds(p).length === 0) {
    put(plan, "SCR-005-A02", err(readError(p, "ia.json")));
  }

  swap(plan, {
    list: ["SCR-005-A03"],
    empty: "SCR-005-A09",
    isEmpty: areas.length === 0,
    failure: screenError,
  });

  const lost =
    !screenError && ui.selectedAreaId && !areas.some((a) => a.id === ui.selectedAreaId)
      ? LOST_SELECTION["SCR-005"]
      : null;
  put(plan, "SCR-005-A04", { ...err(screenError), lostMessage: lost });
  put(plan, "SCR-005-A05", err(screenError));

  const deprecated = blockGroups(areas).deprecated;
  put(plan, "SCR-005-A06", {
    ...err(screenError),
    asideGroups: [{ label: REF_GROUP_LABEL.deprecatedBlock, items: deprecated }],
  });

  if (!hasStoryboard(p)) {
    plan.hidden.add("SCR-005-A07");
    plan.hidden.add("SCR-005-A08");
  } else if ((ui.exportState ?? "대기") === "대기") {
    plan.hidden.add("SCR-005-A08");
  }
}

function scr006(p: string, ui: UiState, _state: State, plan: AreaPlan) {
  // 검증 전에는 파일이 없다. 그것은 실패가 아니라 A07의 '검증 결과가 없습니다'다.
  const failure = readError(p, "validation.json", true);
  const rules = rulesOf(p);
  swap(plan, {
    list: ["SCR-006-A02", "SCR-006-A03", "SCR-006-A04", "SCR-006-A05", "SCR-006-A06"],
    empty: "SCR-006-A07",
    isEmpty: rules.length === 0,
    failure,
  });

  const lost =
    ui.selectedRuleId && rules.length > 0 && !rules.some((r) => (r.rule ?? r.id) === ui.selectedRuleId)
      ? LOST_SELECTION["SCR-006"]
      : null;
  put(plan, "SCR-006-A04", { lostMessage: lost });
  put(plan, "SCR-006-A05", { lostMessage: lost });

  const qa07 = rules.find((r) => r.rule === "QA-07");
  const all = screenFileIds(p).flatMap((id) => screen(p, id)?.areas ?? []);
  put(plan, "SCR-006-A06", {
    asideGroups: qa07
      ? [{ label: REF_GROUP_LABEL.deprecatedBlock, items: blockGroups(all).deprecated }]
      : [],
    // A06 예외 — QA-07 줄이 없으면 묶음 셋을 비우고 '검증 결과가 없습니다'를 보인다.
    ...(qa07 ? {} : { emptyMessage: "검증 결과가 없습니다" }),
  });
  put(plan, "SCR-006-A08", err(readError(p, "_meta/changes.json", true)));
}

/** 판정이 '수정 필요'·'검토 필요' 둘뿐이다(POL-019). 그 밖은 묶음 둘에 넣지 않는다. */
const VERDICTS = ["수정 필요", "검토 필요"];

function scr007(p: string, ui: UiState, state: State, plan: AreaPlan) {
  // 변경이 없으면 파일도 없을 수 있다. A06의 '변경이 없습니다'이고 실패가 아니다.
  const failure = readError(p, "_meta/changes.json", true);
  const changes = arr<{ id: string }>(state.changes);
  swap(plan, {
    list: ["SCR-007-A02", "SCR-007-A03", "SCR-007-A04"],
    empty: "SCR-007-A06",
    isEmpty: changes.length === 0,
    failure,
  });

  const lost =
    ui.selectedChangeId && !changes.some((c) => c.id === ui.selectedChangeId)
      ? LOST_SELECTION["SCR-007"]
      : null;
  const impact = changeImpacts(p, ui.selectedChangeId ?? null);
  const odd = impact.filter((i) => !VERDICTS.includes(i.verdict));
  put(plan, "SCR-007-A04", {
    lostMessage: lost,
    // A04 예외 — 두 판정 밖의 것은 '알 수 없는 판정'으로 따로 세운다.
    asideGroups: [
      {
        label: REF_GROUP_LABEL.unknownVerdict,
        items: odd.map((i) => ({ id: i.item_id, sub: i.verdict || undefined })),
      },
    ],
  });
  put(plan, "SCR-007-A07", { disabledMessage: linkReason(p, null) });
}

function scr008(p: string, _ui: UiState, state: State, plan: AreaPlan) {
  const failure = readError(p, "ia.json");
  swap(plan, {
    list: ["SCR-008-A03"],
    empty: "SCR-008-A07",
    isEmpty: arr(state.screenNodes).length === 0,
    failure,
  });
  for (const id of ["SCR-008-A04", "SCR-008-A05", "SCR-008-A06"]) put(plan, id, err(failure));
  put(plan, "SCR-008-A08", { disabledMessage: linkReason(p, "IA") });
}

/** 화면마다 헤더(A01)가 맡는 파일. 근거는 그 화면 A01의 디스크립션이다(RND-D22).
 *
 *   SCR-001  없음. 읽은 시점이 '저장소'이고 파일 이름을 대지 않는다(디스크립션 4번).
 *            프로젝트마다의 실패는 카드(A02) 자리에 선다.
 *   SCR-002  project.json(타이틀, 1번) · _meta/status.json(읽은 시각, 4번)
 *   SCR-003  _meta/status.json · 지금 문서의 JSON(타이틀 2번, 읽은 시각 5번).
 *            화면설계서 탭(SB)은 문서 JSON이 하나가 아니라 status.json만 본다.
 *   SCR-004  지금 보는 플로우 JSON(2·5번)
 *   SCR-005  지금 보는 화면 파일(2·5번). 고른 화면이 없으면 없음.
 *   SCR-006  project.json(타이틀, 2번) · validation.json(2·5번, 없으면 빈 상태 — RND-D14)
 *   SCR-007  project.json(타이틀의 프로젝트 이름, 2번 — 이름의 출처는 SCR-002-A01 1번)
 *            · _meta/changes.json · validation.json(5번, 둘 다 없으면 빈 상태)
 *   SCR-008  ia.json(2·5번) */
export function headerFiles(screenId: string, ui: UiState, state: State): HeaderFile[] {
  switch (screenId) {
    case "SCR-002":
      return [{ path: "project.json" }, { path: "_meta/status.json" }];
    case "SCR-003": {
      const code = (ui.docCode ?? "REQ") as DocCode;
      return code === "SB"
        ? [{ path: "_meta/status.json" }]
        : [{ path: "_meta/status.json" }, { path: docPath(code) }];
    }
    case "SCR-004":
      return [{ path: docPath((ui.flowKind ?? "user") === "user" ? "UF" : "WF") }];
    case "SCR-005": {
      const sid = (state.screenId as string | null) ?? null;
      return sid ? [{ path: screenPath(sid) }] : [];
    }
    case "SCR-006":
      return [{ path: "project.json" }, { path: "validation.json", optional: true }];
    case "SCR-007":
      return [
        { path: "project.json" },
        { path: "_meta/changes.json", optional: true },
        { path: "validation.json", optional: true },
      ];
    case "SCR-008":
      return [{ path: "ia.json" }];
    default:
      return [];
  }
}

const PLANS: Record<string, (p: string, ui: UiState, state: State, plan: AreaPlan) => void> = {
  "SCR-001": scr001,
  "SCR-002": scr002,
  "SCR-003": scr003,
  "SCR-004": scr004,
  "SCR-005": scr005,
  "SCR-006": scr006,
  "SCR-007": scr007,
  "SCR-008": scr008,
};

/** 그 화면의 영역마다 덧씌울 값과 숨길 영역. `state`는 buildState가 만든 것이다. */
export function planAreas(
  projectId: string,
  screenId: string,
  ui: UiState,
  state: State,
): AreaPlan {
  const plan: AreaPlan = { extras: {}, hidden: new Set() };
  PLANS[screenId]?.(projectId, ui, state, plan);
  header(projectId, plan, screenId, headerFiles(screenId, ui, state));
  return plan;
}

/* ---------------------------------------------------------------- 곁 */

interface Impact {
  item_id: string;
  verdict: string;
}

/** 고른 변경의 `impact`. 고른 것이 없으면 모든 변경의 것을 모은다(A04·A05와 같은 규칙). */
function changeImpacts(p: string, changeId: string | null): Impact[] {
  const list =
    read<{ items?: { change_id?: string; impact?: Impact[] }[] }>(p, "_meta/changes.json")
      ?.items ?? [];
  const sel = changeId ? list.find((c) => c.change_id === changeId) : null;
  return sel ? (sel.impact ?? []) : list.flatMap((c) => c.impact ?? []);
}
