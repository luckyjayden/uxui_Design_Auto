import {
  READ_AT,
  blockRows,
  docPath,
  items as docItems,
  read,
  readError,
  screen,
  screenFileIds,
  screenIds,
  status,
  workUnits,
  type DocCode,
  type Item,
  type StatusRow,
  type WorkUnit,
} from "./load";
import { LINK_UNAVAILABLE, NO_POLICY } from "../base/notices";
import { REF_GROUP_LABEL } from "../blocks/RefList/RefList";
import { READ_ERROR_LABEL } from "../base/ReadError/ReadError";

/* 화면 파일의 `state` 키를 저장소 데이터로 채운다.
 *
 * 화면설계서는 `state`에 **초기값만** 적는다(`[]`, `null`, `"대기"`). 그 자리에
 * 무엇이 들어오는지는 영역의 디스크립션과 인터랙션이 말한다. 이 파일이 그
 * 둘을 읽어 실제 값으로 바꾼다. 파이프라인 v2의 08 Wireframe Rendering이다.
 *
 * **뷰어가 값을 만들어 내지 않는다**(POL-004). 저장소에서 읽은 것만 넣고,
 * 없으면 빈 채로 둔다. 판정도 다시 매기지 않는다(POL-019).
 *
 * 고른 것(`selected*`)은 사람이 누른 결과라 바깥에서 받는다. 그에 딸린
 * 값(고른 항목의 참조, 고른 규칙의 상세 …)은 여기서 끌어낸다. */

/** 사람이 고른 것. 화면이 쥐고 있다가 넘긴다. */
export interface UiState {
  keyword?: string;
  selectedProjectId?: string | null;
  selectedStage?: string | null;
  expandedStage?: string | null;
  expandedNotice?: boolean;
  docCode?: string;
  selectedItemId?: string | null;
  flowKind?: string;
  selectedNodeId?: string | null;
  screenId?: string | null;
  selectedAreaId?: string | null;
  previewState?: Record<string, unknown>;
  selectedRuleId?: string | null;
  selectedChangeId?: string | null;
  exportState?: string;
  repoReadAt?: string | null;
  /** SCR-004-A08이 고른 보는 범위. 작업 단위 ID이거나 '전체'다. */
  scopeId?: string | null;
  /** SCR-008-A03의 지도에서 고른 화면. SCR-005의 `screenId`와 다른 키다. */
  selectedScreenId?: string | null;
  /** SCR-008-A06에서 고른 작업 단위 묶음. */
  selectedUnitId?: string | null;
  /** SCR-003-A04에서 참조를 따라 옮겨 온 자취. 화면을 떠나면 버린다(WF-028). */
  visitedTrail?: string[];
}

type State = Record<string, unknown>;

/* ---------------------------------------------------------------- 공통 */

/** 일곱 단계. 순서는 고정이다(BRQ-0003의 디자인 설명).
 *
 * 라우팅을 거는 쪽도 이것을 읽는다. SCR-002-A05의 '문서 보기'가 어느 화면으로
 * 가는지는 **그 단계의 문서 코드**가 정하기 때문이다(SCR-002-A05 디스크립션 2번). */
export const STAGES: { id: string; name: string; docs: DocCode[] }[] = [
  { id: "project", name: "프로젝트 정의서", docs: [] },
  { id: "requirements", name: "요구사항 정의서", docs: ["REQ"] },
  { id: "policy", name: "정책서", docs: ["POL"] },
  { id: "flow", name: "유저·워크 플로우", docs: ["UF", "WF"] },
  { id: "ia", name: "정보 구조도", docs: ["IA"] },
  { id: "screen", name: "화면설계서", docs: ["SB"] },
  { id: "qa", name: "검증", docs: ["QA"] },
];

const DOC_NAME: Record<DocCode, string> = {
  REQ: "요구사항 정의서",
  POL: "정책서",
  UF: "유저 플로우",
  WF: "워크 플로우",
  IA: "정보 구조도",
  SB: "화면설계서",
  QA: "검증 보고서",
};

/** 상태 줄에서 그 문서의 상태를 꺼낸다. 줄이 없으면 '대기'다(POL-005의 예외). */
function stateOf(rows: StatusRow[], doc: DocCode): string {
  return rows.find((r) => r.doc === doc)?.state ?? "대기";
}

/** 단계 한 칸. BRQ-0003 StageProgress의 `steps` 원소와 같은 꼴이다. */
export interface StageRow {
  id: string;
  name: string;
  state?: string;
  docs?: { id: string; name: string; state: string }[];
  waiting: boolean;
  noWorkUnits?: boolean;
}

/** 일곱 단계를 status.json에서 만든다. */
export function stages(projectId: string): StageRow[] {
  const rows = status(projectId);
  const confirmed = read<{ confirmed?: boolean }>(projectId, "project.json")?.confirmed;
  return STAGES.map((s) => {
    if (s.id === "project") {
      return { id: s.id, name: s.name, state: confirmed ? "승인" : "대기", waiting: !confirmed };
    }
    let docs: { id: string; name: string; state: string }[] = s.docs.map((d) => ({
      id: d,
      name: DOC_NAME[d],
      state: stateOf(rows, d),
    }));
    /* 화면설계서 단계는 작업 단위마다 상태를 따로 갖는다(SCR-002-A04 디스크립션 7번).
     * 묶음은 `ia.json`의 `work_units`, 상태는 `_meta/status.json` SB 줄의 `work_units`다.
     * 줄이 없는 작업 단위는 '대기'다(POL-005의 예외). 작업 단위가 하나도 없으면
     * 배지 자리에 '작업 단위 없음'을 세운다(예외 1번). */
    let noWorkUnits: boolean | undefined;
    if (s.id === "screen") {
      const list = workUnits(projectId);
      const states = unitStates(projectId);
      if (list.length > 0) {
        docs = list.map((u) => ({
          id: u.id,
          name: `${u.id} ${u.title}`,
          state: states[u.id] ?? "대기",
        }));
      } else {
        noWorkUnits = true;
      }
    }
    const own = docs.length === 1 ? docs[0].state : undefined;
    return {
      id: s.id,
      name: s.name,
      state: own,
      docs: docs.length > 1 ? docs : undefined,
      // 사람의 확정·승인을 기다리는 단계
      waiting: docs.some((d) => d.state === "검토 필요"),
      ...(noWorkUnits ? { noWorkUnits } : {}),
    };
  });
}

/** 지금 진행 중인 단계의 자리. 승인이 아닌 첫 단계다. 다 끝났으면 -1이다. */
function currentIndex(projectId: string): number {
  return stages(projectId).findIndex((s) => {
    const all = s.docs ? s.docs.map((d) => d.state) : [s.state];
    return all.some((x) => x !== "승인");
  });
}

/* SCR-002-A03 요약 수치 셋(디스크립션 1번). 0.4.0은 화면 파일이 `metrics`로 가리킨
 * `stages`를 그대로 넘겨 '셀 수 있는 것이 없습니다'만 섰다(RND-D1). 디스크립션이 정한
 * 셋을 status.json과 폴더의 파일 목록에서 센다. 비율도 예상치도 만들지 않는다. */

const REVIEWING = ["검토 필요", "수정 필요"];

function statesOf(s: StageRow): string[] {
  return s.docs ? s.docs.map((d) => d.state) : [s.state ?? "대기"];
}

/** 단계마다 그 수치에 드는지. 수치를 누르면 그 수치에 든 첫 단계를 고른다(A03 인터랙션). */
const STAGE_METRICS: {
  id: string;
  label: string;
  sub: string;
  has: (projectId: string, s: StageRow) => boolean;
}[] = [
  {
    id: "done",
    label: "끝난 단계",
    sub: "문서가 모두 '승인'인 단계",
    has: (_p, s) => statesOf(s).every((x) => x === "승인"),
  },
  {
    id: "review",
    label: "검토 중 단계",
    sub: "'검토 필요'나 '수정 필요' 문서가 있는 단계",
    has: (_p, s) => statesOf(s).some((x) => REVIEWING.includes(x)),
  },
  {
    id: "docs",
    label: "만들어진 문서",
    sub: "실제로 있는 문서 파일",
    has: (p, s) => docsOfStage(s.id).some((d) => !docMissing(p, d)),
  },
];

function docsOfStage(stageId: string): DocCode[] {
  return STAGES.find((x) => x.id === stageId)?.docs ?? [];
}

/** SCR-002-A03의 수치 셋. 만들어진 문서는 단계가 아니라 **문서 파일**을 센다. */
export function stageMetrics(projectId: string) {
  const list = stages(projectId);
  const docs = STAGES.flatMap((x) => x.docs).filter((d) => !docMissing(projectId, d));
  return STAGE_METRICS.map((m) => ({
    id: m.id,
    label: m.label,
    value: m.id === "docs" ? docs.length : list.filter((s) => m.has(projectId, s)).length,
    sub: m.sub,
  }));
}

/** 그 수치에 든 첫 단계의 ID. 없으면 null — 단계를 지어 고르지 않는다. */
export function firstStageOf(projectId: string, metricId: string): string | null {
  const m = STAGE_METRICS.find((x) => x.id === metricId);
  if (!m) return null;
  return stages(projectId).find((s) => m.has(projectId, s))?.id ?? null;
}

/** 그 단계에서 사람을 기다리는 문서. 플로우처럼 둘이 묶였으면 '검토 필요'인 쪽이다. */
export function waitingDocOf(projectId: string, stageId: string): DocCode | null {
  const docs = docsOfStage(stageId);
  const rows = status(projectId);
  return docs.find((d) => stateOf(rows, d) === "검토 필요") ?? docs[0] ?? null;
}

/** POL-005가 정한 다섯 상태의 앞뒤 차례. 앞일수록 뒤처진 것이다. */
const ORDER = ["대기", "수정 필요", "생성 중", "검토 필요", "승인"];

/** 묶인 문서 가운데 뒤처진 쪽을 고른다(POL-006). */
function behindOf(docs: { state: string }[]): string {
  return docs
    .map((d) => d.state)
    .reduce((a, b) => (ORDER.indexOf(a) <= ORDER.indexOf(b) ? a : b));
}

/** 승인된 항목이 바뀐 기록. 없으면 null이다. */
function changeNotice(projectId: string) {
  const changes = read<{ items?: unknown[] }>(projectId, "_meta/changes.json")?.items ?? [];
  if (changes.length === 0) return null;
  return {
    title: "승인된 항목이 바뀌었습니다",
    description: `변경 ${changes.length}건의 영향받는 산출물과 판정을 확인하십시오.`,
  };
}

/* ---------------------------------------------------------------- 작업 단위 */

/** `ia.json`의 `work_units[].flow_scope`. 보는 범위를 가르는 값이 전부 여기 있다.
 *
 * **뷰어가 다시 가르지 않는다**(WF-045, WF-047). 어느 단계가 어느 묶음에 드는지도,
 * 경계를 넘는 선이 무엇인지도 저장소가 정한 것을 그대로 읽는다. */
interface FlowScope {
  uf_steps?: string[];
  uf_branches?: string[];
  uf_exits?: string[];
  counts?: { nodes?: number };
  boundary_out?: { from: string; to: string; to_unit: string }[];
  boundary_in?: { from: string; from_unit: string; to: string }[];
}

type ScopedUnit = WorkUnit & { flow_scope?: FlowScope };

/** 범위 고르개의 '전체'. 작업 단위 ID가 아니라 묶지 않고 보는 자리다(R7). */
export const ALL_SCOPE = "전체";

function units(projectId: string): ScopedUnit[] {
  return workUnits(projectId) as ScopedUnit[];
}

/** 화면설계서의 작업 단위별 상태. `_meta/status.json`의 SB 줄에 적혀 있다. */
function unitStates(projectId: string): Record<string, string> {
  const rows = status(projectId).find((r) => r.doc === "SB")?.work_units ?? [];
  return Object.fromEntries(rows.map((r) => [r.id, r.state]));
}

/** 그 묶음에 드는 단계 ID. `전체`면 null(= 거르지 않는다). */
function scopeSteps(unit: ScopedUnit | null, kind: string): Set<string> | null {
  if (!unit) return null;
  const s = unit.flow_scope ?? {};
  const ids = [...(s.uf_steps ?? []), ...(s.uf_branches ?? []), ...(s.uf_exits ?? [])];
  // R6 워크 플로우 단계는 그것이 참조하는 유저 플로우 단계와 같은 묶음에 든다.
  return new Set(kind === "work" ? ids.map(toWorkStep) : ids);
}

function toWorkStep(id: string): string {
  return id.replace(/^UF-/, "WF-");
}

/* ---------------------------------------------------------------- 화면마다 */

function scr001(projectId: string, ui: UiState): State {
  const rows = status(projectId);
  const list = stages(projectId);
  const cur = currentIndex(projectId);
  // project.json에 이름 칸이 없다. 뷰어가 지어내지 않고 프로젝트 ID를 그대로 쓴다.
  const done = list.filter((s) =>
    s.docs ? s.docs.every((d) => d.state === "승인") : s.state === "승인",
  ).length;
  const over = cur < 0;
  /* A02 예외 — `_meta/status.json`을 읽지 못한 프로젝트는 카드는 보이고 진행 상태
   * 자리에만 '읽지 못했습니다'(깨졌으면 '읽을 수 없습니다')와 파일 경로를 보인다.
   * 배지도 막대도 지어내지 않는다. */
  const statusError = readError(projectId, "_meta/status.json");

  return {
    keyword: ui.keyword ?? "",
    projects: [
      {
        id: projectId,
        name: projectId,
        // 진행 상태는 아직 끝나지 않은 가장 앞선 단계의 것이다(POL-008).
        state: statusError
          ? null
          : over
            ? "승인"
            : list[cur].docs
              ? behindOf(list[cur].docs!)
              : list[cur].state,
        stages: statusError ? [] : list.map((s) => (s.docs ? behindOf(s.docs) : s.state)),
        currentStage: statusError
          ? `${READ_ERROR_LABEL[statusError.kind]} ${statusError.path}`
          : over
            ? "일곱 단계 모두 끝남"
            : `진행 중: ${list[cur].name}`,
        doneCount: `${done} / ${list.length} 단계 끝남`,
        updatedAt: `마지막 변경 ${(rows.find((r) => r.approved_at)?.approved_at ?? "").slice(5) || "—"}`,
      },
    ],
    selectedProjectId: ui.selectedProjectId ?? null,
    repoReadAt: ui.repoReadAt ?? READ_AT,
  };
}

function scr002(projectId: string, ui: UiState): State {
  const list = stages(projectId);
  const sel = list.find((s) => s.id === ui.selectedStage);
  const notice = changeNotice(projectId);

  const waiting = list.filter((s) => s.waiting);
  const head = waiting[0];

  return {
    stages: list,
    currentIndex: currentIndex(projectId),
    // **`selectedStage`는 고른 단계의 요약이다.**
    // SCR-002-A04는 이 키에 쓰기만 하고(`onSelect`) 읽지 않는다. 읽는 쪽은
    // SCR-002-A05의 `summary`다. 그래서 고른 ID가 아니라 요약을 담는다.
    // 고른 ID는 ui가 따로 쥔다.
    selectedStage: sel
      ? {
          title: sel.name,
          meta: sel.docs
            ? [sel.docs.map((d) => `${d.name} ${d.state}`).join(" · ")]
            : [`상태 ${sel.state ?? "—"}`],
        }
      : null,
    expandedStage: ui.expandedStage ?? null,
    expandedNotice: ui.expandedNotice ?? false,
    // 사람을 기다리는 일. 없으면 줄 자체를 보이지 않는다.
    waitingTitle: head ? `${head.name}의 확인을 기다립니다` : undefined,
    waitingOthers: waiting.slice(1).map((s) => ({ id: s.id, title: `${s.name}의 확인을 기다립니다` })),
    // 열린 PR의 실시간 조회는 MVP 밖이다(DRM 2절).
    pullRequests: [],
    changeNotice: notice,
    repoReadAt: ui.repoReadAt ?? READ_AT,
  };
}

const DOC_ORDER: DocCode[] = ["REQ", "POL", "UF", "WF", "IA", "SB", "QA"];

function scr003(projectId: string, ui: UiState): State {
  const rows = status(projectId);
  const code = (ui.docCode ?? "REQ") as DocCode;
  const list = code === "SB" ? [] : docItems(projectId, code as Exclude<DocCode, "SB">);
  const sel = list.find((i) => i.id === ui.selectedItemId) ?? null;

  // 참조는 양쪽으로 본다. 위는 이 항목이 가리키는 것, 아래는 이 항목을 가리키는 것.
  const all = DOC_ORDER.filter((d) => d !== "SB").flatMap((d) =>
    docItems(projectId, d as Exclude<DocCode, "SB">),
  );
  const byId = new Map(all.map((i) => [i.id, i]));
  const parents = (sel?.refs ?? []).map((id) => toRef(id, byId));
  const children = sel
    ? all.filter((i) => (i.refs ?? []).includes(sel.id)).map((i) => toRef(i.id, byId))
    : [];

  return {
    docs: DOC_ORDER.map((d) => ({
      id: d,
      label: DOC_NAME[d],
      state: stateOf(rows, d),
      // 아직 만들어지지 않은 문서는 누를 수 없다. **깨진 문서는 누를 수 있다** —
      // 골라야 그 목록 자리에 '읽을 수 없습니다'가 선다(IQ-05 (1)).
      disabled: d !== "SB" && docMissing(projectId, d),
    })),
    docCode: code,
    items: list.map(toItem),
    selectedItemId: ui.selectedItemId ?? null,
    parentRefs: { label: "상위 항목", items: parents },
    childRefs: { label: "하위 항목", items: children },
    // 따라간 자취는 화면 상태에만 쌓는다. 저장소에 쓰지 않는다(WF-028).
    visitedTrail: ui.visitedTrail ?? [],
    repoReadAt: ui.repoReadAt ?? READ_AT,
  };
}

/** 그 문서의 파일이 아직 없는가. 깨진 것은 '있다'로 본다. */
export function docMissing(projectId: string, d: DocCode): boolean {
  if (d === "SB") return screenFileIds(projectId).length === 0;
  return readError(projectId, docPath(d))?.kind === "missing";
}

function toItem(i: Item) {
  return {
    id: i.id,
    title: i.title,
    description: i.description,
    origin: i.origin,
  };
}

/** 참조 한 줄. 저장소에 없는 ID는 끊긴 참조다(POL-011). */
function toRef(id: string, byId: Map<string, Item>) {
  const hit = byId.get(id);
  return hit
    ? { id, title: hit.title }
    : { id, broken: true, sub: "아직 만들어지지 않았거나 지워진 항목입니다" };
}

function scr004(projectId: string, ui: UiState): State {
  const rows = status(projectId);
  const kind = ui.flowKind ?? "user";
  const steps = docItems(projectId, kind === "user" ? "UF" : "WF");

  /* A08 범위 고르개. 묶음도 수도 `ia.json`에서 읽은 것이고 뷰어가 세지 않는다
   * (REQ-020, R8). '전체'의 수는 `flow_scope_rule.counts.uf_steps`에 적힌 값이다. */
  const list = units(projectId);
  const ia = read<{ flow_scope_rule?: { counts?: { uf_steps?: number } } }>(
    projectId,
    "ia.json",
  );
  const iaError = readError(projectId, "ia.json");
  const whole = ia?.flow_scope_rule?.counts?.uf_steps;
  const scopes = [
    ...list.map((u) => ({
      id: u.id,
      label: u.title,
      count: u.flow_scope?.counts?.nodes ?? null,
    })),
    // R7 '전체'를 선택지로 남긴다. 없애지 않는다.
    { id: ALL_SCOPE, label: ALL_SCOPE, count: whole ?? null },
  ];
  // 기본값은 첫 묶음이다(R7). 묶음이 하나도 없으면 '전체'만 남는다.
  const scopeId = ui.scopeId ?? list[0]?.id ?? ALL_SCOPE;
  const scope = list.find((u) => u.id === scopeId) ?? null;
  const inScope = scopeSteps(scope, kind);
  const has = (id: string) => inScope === null || inScope.has(id);

  const nodes = steps
    .filter((s) => has(s.id))
    .map((s) => ({
      id: s.id,
      title: s.title,
      type: (s as { step_type?: string }).step_type,
    }));
  // 연결 하나가 두 영역에 간다. A03(BRQ-0009)은 다이어그램의 선으로 읽고
  // A04(BRQ-0008)는 참조 줄로 읽는다. 화면 파일이 둘 다 `edges`를 가리키므로
  // 한 객체가 두 모양을 함께 든다. 값은 모두 플로우 JSON에서 온 것이다.
  const edges = steps
    .filter((s) => has(s.id))
    .flatMap((s) =>
      ((s as { next?: { to: string; condition?: string; policy?: string }[] }).next ?? [])
        // R4 양 끝이 한 묶음에 함께 있는 선만 그 묶음 안에 긋는다. 한쪽 끝이
        // 밖인 선은 지우지 않고 아래 boundaryTags가 꼬리표로 받는다(R5).
        .filter((n) => has(n.to))
        .map((n) => ({
          from: s.id,
          to: n.to,
          condition: n.condition,
          policy: n.policy ?? null,
          // 참조 줄로 읽을 때의 모양. ID 배지는 그 갈래에 걸린 정책이다.
          id: n.policy ?? `${s.id}-${n.to}`,
          title: n.condition,
          // 정책이 없는 갈래는 갈 곳이 없어 누를 수 없다(POL-011).
          broken: !n.policy,
          sub: n.policy ? undefined : "이 갈래에 정책이 없습니다",
        })),
    );

  /* R5 경계를 넘는 선의 꼬리표. 건너편 노드를 그리지 않는 대신 어느 묶음의
   * 어느 단계로 이어지는지를 적는다. '전체'를 고르면 하나도 없다. */
  const step = kind === "work" ? toWorkStep : (id: string) => id;
  const boundaryTags = scope
    ? [
        ...(scope.flow_scope?.boundary_out ?? []).map((b) => ({
          nodeId: step(b.from),
          direction: "out",
          label: "다른 묶음으로 나간다",
          unitId: b.to_unit,
          stepId: step(b.to),
        })),
        ...(scope.flow_scope?.boundary_in ?? []).map((b) => ({
          nodeId: step(b.to),
          direction: "in",
          label: "다른 묶음에서 들어온다",
          unitId: b.from_unit,
          stepId: step(b.from),
        })),
      ]
    : [];

  return {
    flows: [
      { id: "user", label: "유저 플로우", state: stateOf(rows, "UF") },
      { id: "work", label: "워크 플로우", state: stateOf(rows, "WF") },
    ],
    flowKind: kind,
    scopes,
    scopeId,
    /* A08 예외 4번·6번. `ia.json`을 읽지 못했을 때만 그 파일의 저장소 경로를 세운다.
     * 없으면 "missing"('읽지 못했습니다'), 깨졌으면 "broken"('읽을 수 없습니다')이다.
     * load.ts가 글자로 묶어 실행 중에 풀므로 둘을 가를 수 있다(0.5.0). 읽었으면 둘 다
     * `null`이라 고르개에 아무것도 서지 않는다 — 경로를 지어내지 않는다(POL-004). */
    iaErrorPath: iaError?.path ?? null,
    iaErrorKind: iaError?.kind ?? null,
    nodes,
    edges,
    boundaryTags,
    selectedNodeId: ui.selectedNodeId ?? null,
    exportState: ui.exportState ?? "대기",
    repoReadAt: ui.repoReadAt ?? READ_AT,
  };
}

/* ---------------------------------------------------------------- 블록 묶음 */

/** 블록 참조 한 줄. BRQ-0013이 그린다. */
interface BlockRef {
  id: string;
  title?: string;
  sub?: string;
  /** 화면 파일이 적은 Major 버전 범위. 없으면 블록이 '버전 범위 없음'을 보인다. */
  meta?: string;
}

/** 화면 영역이 쓴 블록을 넷으로 가른다 — 라이브러리 · 등록 요청 · 알 수 없음 · 폐기.
 *
 * 무엇이 라이브러리 블록이고 무엇이 등록 요청인지는 `viewer/blocks.json`의 `source`가
 * 말한다(07이 레지스트리와 맞대어 적은 것). 뷰어가 접두어로 짐작하지 않는다 — 0.4.0은
 * `BLK`/`BRQ` 접두어로 갈라 '알 수 없음'이 늘 비었다(IQ-04 (나)). blocks.json에 없는
 * ID가 '알 수 없는 블록'이고, `deprecated`가 참인 줄은 '폐기된 블록'으로 따로 둔다. */
export function blockGroups(areas: { id: string; title: string; block: { id: string; version: string } }[]) {
  const rows = new Map(blockRows().map((b) => [b.block_id, b]));
  const order: string[] = [];
  const byBlock = new Map<string, typeof areas>();
  for (const a of areas) {
    const id = a.block?.id;
    if (!id) continue;
    if (!byBlock.has(id)) {
      byBlock.set(id, []);
      order.push(id);
    }
    byBlock.get(id)!.push(a);
  }
  const ref = (id: string): BlockRef => {
    const used = byBlock.get(id)!;
    const range = used.find((a) => a.block.version)?.block.version;
    return {
      id,
      title: used[0].title,
      sub: used.map((a) => a.id).join(" · "),
      meta: range || undefined,
    };
  };
  const pick = (pred: (id: string) => boolean) => order.filter(pred).map(ref);
  const row = (id: string) => rows.get(id);
  return {
    library: pick((id) => row(id)?.source === "library" && !row(id)?.deprecated),
    requested: pick((id) => row(id)?.source === "request" && !row(id)?.deprecated),
    unknown: pick((id) => !row(id) || (row(id)!.source !== "library" && row(id)!.source !== "request")),
    deprecated: pick((id) => Boolean(row(id)?.deprecated)),
  };
}

/** SCR-005가 탭으로 늘어놓을 화면. `ia.json`의 차례를 따르고, 읽지 못했으면 폴더에
 *  실제로 있는 화면 파일로 세운다. */
function screenTabIds(projectId: string): string[] {
  const fromIa = screenIds(projectId);
  return fromIa.length > 0 ? fromIa : screenFileIds(projectId);
}

function scr005(projectId: string, ui: UiState): State {
  const ids = screenTabIds(projectId);
  const sid = ui.screenId ?? ids[0] ?? null;
  const s = sid ? screen(projectId, sid) : null;
  const areas = s?.areas ?? [];
  const area = areas.find((a) => a.id === ui.selectedAreaId) ?? null;
  const groups = blockGroups(areas);
  const files = new Set(screenFileIds(projectId));
  const states = unitStates(projectId);
  const unitOf = (id: string) => workUnits(projectId).find((u) => (u.screens ?? []).includes(id));

  // 요구사항·정책 줄의 제목은 그 문서에서 읽는다(WF-020). 없는 ID는 끊긴 참조다(POL-011).
  const reqs = new Map(docItems(projectId, "REQ").map((i) => [i.id, i]));
  const pols = new Map(docItems(projectId, "POL").map((i) => [i.id, i]));

  return {
    screens: ids.map((id) => {
      const unit = unitOf(id);
      return {
        id,
        label: screen(projectId, id)?.title ?? id,
        // 탭의 배지는 그 화면이 속한 작업 단위의 화면설계서 상태다.
        state: unit ? (states[unit.id] ?? "대기") : null,
        // 아직 쓰지 않은 작업 단위의 화면은 파일이 없어 고를 수 없다(A02 예외).
        disabled: !files.has(id),
      };
    }),
    screenId: sid,
    screenAreas: areas,
    selectedAreaId: ui.selectedAreaId ?? null,
    previewState: ui.previewState ?? (s?.state ?? {}),
    areaDescription: area?.description ?? [],
    areaExceptions: area?.exceptions ?? [],
    areaRequirements: {
      label: "요구사항",
      items: (area?.requirements ?? []).map((id) => toRef(id, reqs)),
    },
    areaPolicies: {
      label: "정책",
      items: (area?.policies ?? []).map((id) => toRef(id, pols)),
      // 영역을 골랐는데 걸린 정책이 없으면 그 묶음 머리 아래 이 글이 선다(A04·A05 예외).
      emptyMessage: area ? NO_POLICY : undefined,
    },
    libraryBlocks: { label: "라이브러리", items: groups.library },
    requestedBlocks: { label: "등록 요청", items: groups.requested },
    unknownBlocks: { label: REF_GROUP_LABEL.unknownBlock, items: groups.unknown },
    exportState: ui.exportState ?? "대기",
    repoReadAt: ui.repoReadAt ?? READ_AT,
  };
}

interface Rule extends Item {
  rule?: string;
  result?: string;
  targets?: string[];
  owner_agent?: string | null;
  metric?: number | null;
}

/** 검증 규칙 일곱. 시스템 규칙이라 번호가 정해져 있다(SCR-006-A03 디스크립션 1번).
 *  `validation.json`에 줄이 없는 규칙은 판정 없이 서고 누를 수 없다(A03 예외). */
export const QA_RULES = ["QA-01", "QA-02", "QA-03", "QA-04", "QA-05", "QA-06", "QA-07"];

/** 담당 에이전트 → 그 에이전트가 만드는 문서. 'PR 보기'가 어느 문서의 PR인지 정한다. */
const DOC_OF_AGENT: Record<string, DocCode> = {
  requirements: "REQ",
  policy: "POL",
  flow: "UF",
  ia: "IA",
  screen: "SB",
  qa: "QA",
};

/** 그 문서로 가는 바깥 링크를 세우지 못한 까닭(base/notices.ts LINK_UNAVAILABLE).
 *
 * 저장소에 GitHub 주소가 없어 바깥 링크는 늘 비활성이다(POL-004). 까닭만 가른다.
 *   파일이 아직 없다                       → '아직 만들어지지 않았습니다'
 *   상태가 '검토 필요'인데 PR 번호가 없다  → 'PR이 아직 열리지 않았습니다'
 *   그 밖                                  → '연결할 곳이 없습니다' */
export function linkReason(projectId: string, doc: DocCode | null | undefined): string {
  if (doc) {
    if (docMissing(projectId, doc)) return LINK_UNAVAILABLE.notCreated;
    const row = status(projectId).find((r) => r.doc === doc);
    if (row?.state === "검토 필요" && !row.pr) return LINK_UNAVAILABLE.prNotOpen;
  }
  return LINK_UNAVAILABLE.noLink;
}

/** 검증 규칙 줄. `validation.json`이 없거나 깨졌으면 빈 배열. */
export function rulesOf(projectId: string): Rule[] {
  return (read<{ items?: Rule[] }>(projectId, "validation.json")?.items ?? []) as Rule[];
}

/** 그 요약 수치에 든 첫 규칙(SCR-006-A02 인터랙션). 없으면 null. */
export function firstRuleOf(projectId: string, metricId: string): string | null {
  const rules = rulesOf(projectId);
  const hit =
    metricId === "passed"
      ? rules.find((r) => r.result === "통과")
      : metricId === "failed"
        ? rules.find((r) => r.result === "실패")
        : metricId === "metric"
          ? rules.find((r) => r.rule === "QA-01")
          : undefined;
  return hit ? (hit.rule ?? hit.id) : null;
}

function scr006(projectId: string, ui: UiState): State {
  const rules = rulesOf(projectId);
  const sel = rules.find((r) => (r.rule ?? r.id) === ui.selectedRuleId) ?? null;
  const passed = rules.filter((r) => r.result === "통과").length;
  const failed = rules.filter((r) => r.result === "실패");
  // 반영률은 QA-01 줄의 metric 그대로다. 없으면 '수치 없음'이고 0을 만들지 않는다(A02 예외).
  const qa01 = rules.find((r) => r.rule === "QA-01");
  const metric = qa01?.metric ?? null;

  const targets = sel?.targets ?? failed.flatMap((r) => r.targets ?? []);
  const isScreen = (t: string) => t.startsWith("SCR-") || t.startsWith("WU-");

  // 규칙 일곱 가운데 파일에 줄이 없는 것도 자리를 둔다. 판정은 비운다(A03 예외).
  const present = new Set(rules.map((r) => r.rule ?? r.id));
  const missingRules = rules.length > 0 ? QA_RULES.filter((id) => !present.has(id)) : [];

  // A06은 QA-07 줄이 있을 때만 묶음을 세운다. 줄이 없으면 셋 다 비운다(A06 예외).
  const qa07 = rules.find((r) => r.rule === "QA-07");
  const all = screenFileIds(projectId).flatMap((id) => screen(projectId, id)?.areas ?? []);
  const groups = qa07 ? blockGroups(all) : { library: [], requested: [], unknown: [] };

  const owner = sel?.owner_agent ?? null;

  return {
    summary: [
      { id: "passed", label: "통과한 규칙", value: passed, sub: `규칙 ${rules.length}개 가운데` },
      { id: "failed", label: "실패한 규칙", value: failed.length, sub: "담당 에이전트가 정해져 있습니다" },
      {
        id: "metric",
        label: "요구사항 반영률",
        value: metric,
        sub: "QA-01이 센 값",
        missing: metric === null || undefined,
      },
    ],
    rules: [
      ...rules.map((r) => ({
        id: r.rule ?? r.id,
        title: r.title ?? r.rule ?? r.id,
        description: r.owner_agent ? `넘길 담당: ${r.owner_agent}` : undefined,
        // 판정은 파일 그대로다. 비어 있으면 null이고 블록이 '판정 없음'을 세운다.
        verdict: r.result ?? null,
        meta: (r.targets?.length ?? 0) > 0 ? `${r.targets!.length}건` : undefined,
      })),
      ...missingRules.map((id) => ({ id, title: id, verdict: null })),
    ],
    selectedRuleId: ui.selectedRuleId ?? null,
    ruleDetail: sel
      ? {
          title: `${sel.rule ?? sel.id} ${sel.title ?? ""}`.trim(),
          meta: [
            owner ? `넘길 담당: ${owner}` : LINK_UNAVAILABLE.noOwner,
            (sel.targets?.length ?? 0) > 0 ? `실패 항목 ${sel.targets!.length}건` : null,
            sel.rule === "QA-01" && metric !== null ? `요구사항 반영률 ${metric}` : null,
          ].filter((x): x is string => typeof x === "string"),
        }
      : null,
    ruleVerdict: sel?.result ?? null,
    /* A04 인터랙션 '고른 규칙의 링크를 다시 만든다'. 담당을 다시 부르는 세션 링크와
     * 그 산출물의 PR 링크 둘이다. 주소가 저장소에 없어 둘 다 비활성이고 까닭이 다르다.
     * 담당이 비었으면 세션 링크는 '넘길 담당이 적혀 있지 않습니다'다(A04 예외). */
    ruleLinks: sel
      ? [
          {
            label: "담당 에이전트에게 다시 요청",
            disabledMessage: owner ? LINK_UNAVAILABLE.noLink : LINK_UNAVAILABLE.noOwner,
          },
          {
            label: "PR 보기",
            disabledMessage: linkReason(projectId, owner ? DOC_OF_AGENT[owner] : null),
          },
        ]
      : [],
    docTargets: { label: "문서 항목", items: targets.filter((t) => !isScreen(t)).map((id) => ({ id })) },
    screenTargets: { label: "화면·작업 단위", items: targets.filter(isScreen).map((id) => ({ id })) },
    libraryBlocks: { label: "라이브러리", items: groups.library },
    requestedBlocks: { label: "등록 요청", items: groups.requested },
    unknownBlocks: { label: REF_GROUP_LABEL.unknownBlock, items: groups.unknown },
    changeNotice: changeNotice(projectId),
    repoReadAt: ui.repoReadAt ?? READ_AT,
  };
}

interface Change {
  change_id?: string;
  item_id?: string;
  before?: string;
  after?: string;
  by?: string;
  commit?: string;
  impact?: { item_id: string; verdict: string }[];
}

function scr007(projectId: string, ui: UiState): State {
  const changes = (read<{ items?: Change[] }>(projectId, "_meta/changes.json")?.items ?? []) as Change[];
  const sel = changes.find((c) => c.change_id === ui.selectedChangeId) ?? null;
  const impact = sel?.impact ?? changes.flatMap((c) => c.impact ?? []);
  // 판정은 changes.json에 적힌 것을 그대로 쓴다. 뷰어가 매기지 않는다(POL-019).
  const of = (v: string) => impact.filter((i) => i.verdict === v).map((i) => ({ id: i.item_id }));

  const rules = read<{ items?: Rule[] }>(projectId, "validation.json")?.items ?? [];
  const failedTargets = (rules as Rule[])
    .filter((r) => r.result === "실패")
    .flatMap((r) => (r.targets ?? []).map((id) => ({ id, sub: `${r.rule} 실패` })));

  return {
    summary: [
      { id: "changes", label: "변경", value: changes.length, sub: "승인된 항목이 바뀐 기록" },
      { id: "fix", label: "수정 필요", value: of("수정 필요").length, sub: "바뀐 항목을 참조하는 하위" },
      { id: "review", label: "검토 필요", value: of("검토 필요").length, sub: "바뀐 항목이 참조하던 상위" },
    ],
    changes: changes.map((c) => ({
      id: c.change_id ?? "",
      title: c.item_id,
      description: c.by ? `바꾼 주체: ${c.by}` : undefined,
      meta: c.impact ? `${c.impact.length}건` : undefined,
    })),
    selectedChangeId: ui.selectedChangeId ?? null,
    needsFix: { label: "수정 필요", items: of("수정 필요") },
    needsReview: { label: "검토 필요", items: of("검토 필요") },
    failedTargets: { label: "검증 실패에서", items: failedTargets },
    impactedTargets: { label: "변경 영향에서", items: impact.map((i) => ({ id: i.item_id })) },
    repoReadAt: ui.repoReadAt ?? READ_AT,
  };
}

/** `ia.json`의 화면 항목 한 줄. 지도가 노드로 쓴다. */
interface IaScreen extends Item {
  menu?: string;
  group?: string;
  transitions?: { to: string; trigger: string }[];
}

/** 고른 화면 카드에서 나가는 길 둘(SCR-008-A04).
 *
 * 값만 만든다. 누르는 자리는 `screens/transitions.ts`가 같은 목록을 받아
 * `onClick`을 끼워 넣는다. 두 곳이 같은 함수를 보므로 어긋나지 않는다. */
export interface ScreenLink {
  label: string;
  internal: true;
  /** 갈 화면. */
  to: string;
  /** 닿는 화면이 처음부터 들고 있을 값. */
  carry: UiState;
  /** 갈 수 없는 길. 화면 파일이 아직 없는 자리다. */
  disabled?: boolean;
  reason?: string;
}

export function screenLinksFor(projectId: string, screenId: string | null): ScreenLink[] {
  if (!screenId) return [];
  // 화면 파일이 아직 없으면 '화면설계서 보기'를 누를 수 없다(WF-044, POL-004).
  const hasFile = screen(projectId, screenId) !== null;
  return [
    {
      label: "화면설계서 보기",
      internal: true,
      to: "SCR-005",
      carry: { screenId, selectedAreaId: null },
      disabled: !hasFile,
      reason: hasFile ? undefined : "아직 만들어지지 않았습니다",
    },
    {
      label: "항목으로 읽기",
      internal: true,
      to: "SCR-003",
      carry: { docCode: "IA", selectedItemId: screenId },
    },
  ];
}

/* SCR-008 정보 구조도 지도.
 *
 * 화면도 이동도 작업 단위도 `ia.json`에 적힌 것을 그대로 옮긴다. 수를 화면에
 * 박아 두지 않고 파일에서 세어 보인다(REQ-020). 항목의 본문과 상위·하위 참조를
 * 읽는 일은 문서 보기(SCR-003)가 맡고 여기서 다시 하지 않는다(POL-022). */
function scr008(projectId: string, ui: UiState): State {
  const list = docItems(projectId, "IA") as IaScreen[];
  const known = new Set(list.map((s) => s.id));
  const titleOf = (id: string) => list.find((s) => s.id === id)?.title ?? id;

  const edges = list.flatMap((s) =>
    (s.transitions ?? []).map((t) => ({
      from: s.id,
      to: t.to,
      trigger: t.trigger,
      // 대상 화면이 `items`에 없으면 화살표를 긋지 않고 끊긴 표시만 붙인다(POL-011).
      broken: !known.has(t.to),
    })),
  );

  const group = units(projectId);
  const states = unitStates(projectId);
  const unitOf = (id: string) => group.find((u) => (u.screens ?? []).includes(id)) ?? null;

  /* 읽지 못해서 0인 것과 실제로 0인 것을 문구로 가른다(A02 예외). 수를 지어내지
   * 않는다. 읽지 못했으면 그 칸에 '읽지 못했습니다'(깨졌으면 '읽을 수 없습니다')와
   * 파일 경로가 선다 — 칸(metrics 원소)의 `errorKind`·`errorPath`다(BRQ-0002 0.2.0). */
  const iaError = readError(projectId, "ia.json");
  const count = (value: number, sub: string) =>
    iaError
      ? { value: null, sub, errorKind: iaError.kind, errorPath: iaError.path }
      : { value, sub };

  const sel = list.find((s) => s.id === ui.selectedScreenId) ?? null;
  const selUnit = sel ? unitOf(sel.id) : null;
  const links = screenLinksFor(projectId, sel?.id ?? null);

  return {
    counts: [
      { id: "screens", label: "화면", ...count(list.length, "ia.json의 items") },
      { id: "transitions", label: "화면 간 이동", ...count(edges.length, "모든 화면의 transitions") },
      { id: "workUnits", label: "작업 단위", ...count(group.length, "ia.json의 work_units") },
    ],
    screenNodes: list.map((s) => ({
      id: s.id,
      title: s.title,
      menu: s.menu ?? null,
      group: s.group ?? null,
      unitId: unitOf(s.id)?.id ?? null,
      broken: (s.transitions ?? []).some((t) => !known.has(t.to)),
    })),
    screenEdges: edges,
    selectedScreenId: ui.selectedScreenId ?? null,
    selectedScreenCard: sel
      ? {
          title: `${sel.id} ${sel.title}`,
          meta: [
            sel.menu ? `메뉴 ${sel.menu}` : null,
            sel.group ? `그룹 ${sel.group}` : null,
            selUnit ? `작업 단위 ${selUnit.id} ${selUnit.title}` : "속한 작업 단위가 없습니다",
            sel.description,
          ].filter((x): x is string => typeof x === "string"),
        }
      : null,
    // 한 카드에 화면 하나, 작업 단위 하나라 뒤처진 쪽을 고르지 않는다(POL-006 밖).
    selectedScreenState: selUnit ? (states[selUnit.id] ?? "대기") : null,
    screenLinks: links,
    outgoingTransitions: {
      label: "나가는 이동",
      items: (sel?.transitions ?? []).map((t) => ({
        id: t.to,
        title: known.has(t.to) ? titleOf(t.to) : t.to,
        sub: t.trigger,
        broken: !known.has(t.to),
      })),
    },
    incomingTransitions: {
      label: "들어오는 이동",
      items: sel
        ? list.flatMap((s) =>
            (s.transitions ?? [])
              .filter((t) => t.to === sel.id)
              .map((t) => ({ id: s.id, title: s.title, sub: t.trigger })),
          )
        : [],
    },
    workUnits: group.map((u) => ({
      id: u.id,
      title: u.title,
      state: states[u.id] ?? "대기",
      screens: (u.screens ?? []).map((id) => ({
        id,
        title: known.has(id) ? titleOf(id) : id,
        broken: !known.has(id),
      })),
    })),
    selectedUnitId: ui.selectedUnitId ?? null,
    /* A03의 인터랙션 '고른 작업 단위의 이름을 다시 읽는다'. 고른 묶음의
     * `work_units` 제목을 그대로 옮기고, 고른 것이 없거나 그 묶음이 파일에
     * 없으면 `null`로 둔다. 이름을 지어내지 않는다(POL-004, REQ-020). */
    selectedUnitTitle: group.find((u) => u.id === ui.selectedUnitId)?.title ?? null,
    repoReadAt: ui.repoReadAt ?? READ_AT,
  };
}

const BUILDERS: Record<string, (p: string, ui: UiState) => State> = {
  "SCR-001": scr001,
  "SCR-002": scr002,
  "SCR-003": scr003,
  "SCR-004": scr004,
  "SCR-005": scr005,
  "SCR-006": scr006,
  "SCR-007": scr007,
  "SCR-008": scr008,
};

/**
 * 그 화면의 state를 만든다.
 *
 * 화면 파일의 `state`를 바탕으로 깔고 그 위에 저장소에서 읽은 값을 덮는다.
 * 화면 파일에 없는 키는 넣지 않는다 — 설계에 없는 값을 지어내지 않기 위해서다.
 * 다만 블록이 쓰는 곁값(`currentIndex` 같은 것)은 더한다.
 */
export function buildState(projectId: string, screenId: string, ui: UiState = {}): State {
  const base = screen(projectId, screenId)?.state ?? {};
  const built = BUILDERS[screenId]?.(projectId, ui) ?? {};
  return { ...base, ...built };
}
