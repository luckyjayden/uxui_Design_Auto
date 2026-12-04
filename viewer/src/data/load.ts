/* 저장소를 읽는 유일한 통로다(DEV 9절).
 *
 * 화면은 파일 경로를 직접 알지 않는다. 여기를 거쳐야만 프로젝트 데이터에 닿는다.
 * 경계가 깨지는 모습은 화면 컴포넌트에 `../../projects/...` 같은 경로가 생기는 것이다.
 *
 * 읽기만 한다(POL-034). 쓰는 함수를 여기에 만들지 않는다. 데이터는 빌드할 때
 * 글자로 묶여 들어가고 실행 중에 JSON으로 푼다. 네트워크를 쓰지 않는다.
 *
 * **파일 경로를 아는 곳은 여기 하나다.** 읽기 실패를 화면에 보일 때도 경로는
 * `repoPath`·`readError`가 만들고 화면은 받은 글자를 그대로 넘긴다.
 */

/* ---------------------------------------------------------------- 형 */

export type DocCode = "REQ" | "POL" | "UF" | "WF" | "IA" | "SB" | "QA";

export interface Item {
  id: string;
  title: string;
  description: string;
  refs: string[];
  origin: "ai" | "human";
  updated_at: string;
  [key: string]: unknown;
}

export interface Screen extends Item {
  state: Record<string, unknown>;
  areas: Area[];
}

export interface Area {
  id: string;
  title: string;
  block: { id: string; version: string };
  props: Record<string, unknown>;
  requirements: string[];
  policies: string[];
  description: string[];
  interactions: { trigger: string; set: string | null; result: string }[];
  exceptions: string[];
}

export interface WorkUnit {
  id: string;
  title: string;
  description: string;
  screens: string[];
  refs: string[];
}

export interface StatusRow {
  doc: DocCode;
  state: string;
  approved_by: string | null;
  approved_at: string | null;
  pr: number | null;
  work_units?: { id: string; state: string; pr: number | null }[];
}

export interface ProjectSummary {
  id: string;
  title: string;
  status: StatusRow[];
}

/* ---------------------------------------------------------------- 읽기 */

/* 빌드할 때 projects/ 아래의 JSON을 **글자 그대로** 묶어 들인다(`?raw`).
 *
 * 0.4.0까지는 JSON으로 묶었다(`eager` + `import: "default"`). 그러면 깨진 JSON이
 * **빌드를 멈춰** 화면에 닿지 못했다. 2026-12-04 사람이 정한 것 — 읽기 실패는
 * 화면에 글로 보인다. 깨진 JSON이면 '읽을 수 없습니다', 없는 파일이면 '읽지
 * 못했습니다'와 파일 경로. 그래서 글자로 묶고 **실행 중에** `JSON.parse`해 갈라 낸다.
 * 실행 중 읽기가 아니다. 네트워크도 파일 시스템도 쓰지 않는다. */
const SOURCES: Record<string, string> = import.meta.glob<string>(
  "../../../projects/*/**/*.json",
  { eager: true, query: "?raw", import: "default" },
);

/* 뷰어의 블록 목록(07이 쓰는 viewer/blocks.json). 등록 요청인지 라이브러리 블록인지를
 * 여기서 읽는다. 프로젝트 파일이 아니라 경로를 따로 둔다. */
const VIEWER_SOURCES: Record<string, string> = import.meta.glob<string>("../../blocks.json", {
  eager: true,
  query: "?raw",
  import: "default",
});

const PREFIX = "../../../projects/";
const BLOCKS_KEY = "../../blocks.json";

/** 시험이 갈아 끼운 파일. 키는 SOURCES와 같다. `null`이면 없는 파일로 본다. */
const OVERRIDES = new Map<string, string | null>();

/** 읽기 한 번의 결과. 깨진 것과 없는 것을 가른다. */
export type ReadErrorKind = "missing" | "broken";

export type ReadResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: ReadErrorKind };

/** 읽지 못한 파일 하나. 화면에 '읽지 못했습니다'·'읽을 수 없습니다'와 경로로 선다. */
export interface ReadFailure {
  kind: ReadErrorKind;
  /** 저장소 경로. `projects/<id>/...` */
  path: string;
}

const PARSED = new Map<string, ReadResult<unknown>>();

function sourceOf(key: string): string | undefined {
  if (OVERRIDES.has(key)) return OVERRIDES.get(key) ?? undefined;
  return SOURCES[key] ?? VIEWER_SOURCES[key];
}

function parse(key: string): ReadResult<unknown> {
  const hit = PARSED.get(key);
  if (hit) return hit;
  const text = sourceOf(key);
  let out: ReadResult<unknown>;
  if (text === undefined) {
    out = { ok: false, kind: "missing" };
  } else {
    try {
      out = { ok: true, data: JSON.parse(text) };
    } catch {
      out = { ok: false, kind: "broken" };
    }
  }
  PARSED.set(key, out);
  return out;
}

/** 묶여 들어온 키를 `<project-id>/<나머지 경로>`로 바꾼다. */
function split(key: string): [string, string] | null {
  if (!key.startsWith(PREFIX)) return null;
  const rest = key.slice(PREFIX.length);
  const slash = rest.indexOf("/");
  if (slash < 0) return null;
  return [rest.slice(0, slash), rest.slice(slash + 1)];
}

function allKeys(): string[] {
  const keys = new Set(Object.keys(SOURCES));
  for (const [k, v] of OVERRIDES) {
    if (v === null) keys.delete(k);
    else keys.add(k);
  }
  return [...keys];
}

/** 한 프로젝트의 파일 하나를 읽어 깨졌는지 없는지까지 돌려준다. 던지지 않는다. */
export function readResult<T = unknown>(projectId: string, path: string): ReadResult<T> {
  return parse(`${PREFIX}${projectId}/${path}`) as ReadResult<T>;
}

/** 한 프로젝트의 파일 하나를 읽는다. 없거나 깨졌으면 null. 던지지 않는다. */
export function read<T = unknown>(projectId: string, path: string): T | null {
  const r = readResult<T>(projectId, path);
  return r.ok ? r.data : null;
}

/** 그 파일을 읽지 못했으면 무엇이 어디서 잘못됐는지. 읽었으면 null.
 *
 * `optional`이면 **없는 것은 실패로 보지 않는다.** 화면설계서가 '아직 없을 때'를
 * 빈 상태로 정한 파일(검증 전의 `validation.json`, 변경이 없는 `_meta/changes.json`)이
 * 그렇다. 깨진 것은 언제나 실패다. */
export function readError(
  projectId: string,
  path: string,
  optional = false,
): ReadFailure | null {
  const r = readResult(projectId, path);
  if (r.ok) return null;
  if (optional && r.kind === "missing") return null;
  return { kind: r.kind, path: repoPath(projectId, path) };
}

/** 시험만 쓴다. 그 파일을 글자 `text`로 갈아 끼우거나(`null`이면 없앤다) 되돌린다.
 *  깨진 JSON과 없는 파일을 빌드를 멈추지 않고 만들어 보는 자리다. 쓰는 것이 아니다 —
 *  묶여 들어온 글자 위에 메모리로만 덮는다. */
export function __overrideForTest(projectId: string, path: string, text: string | null): void {
  OVERRIDES.set(`${PREFIX}${projectId}/${path}`, text);
  PARSED.clear();
}

/** 시험만 쓴다. 갈아 끼운 것을 모두 걷는다. */
export function __resetOverridesForTest(): void {
  OVERRIDES.clear();
  PARSED.clear();
}

/** 그 파일의 저장소 경로. 읽지 못했을 때 '어느 파일인지'를 보이는 데만 쓴다.
 *  경로를 아는 곳은 이 파일 하나다(DEV 9절). */
export function repoPath(projectId: string, path: string): string {
  return `projects/${projectId}/${path}`;
}

/** 저장소에 있는 프로젝트 ID 전부. */
export function projectIds(): string[] {
  const ids = new Set<string>();
  for (const key of allKeys()) {
    const parts = split(key);
    if (parts) ids.add(parts[0]);
  }
  return [...ids].sort();
}

/** 문서 코드 → 처리용 JSON 파일 이름. 데이터 규격 2절. */
const DOC_FILE: Record<Exclude<DocCode, "SB">, string> = {
  REQ: "requirements.json",
  POL: "policies.json",
  UF: "user-flow.json",
  WF: "workflow.json",
  IA: "ia.json",
  QA: "validation.json",
};

/** 그 문서의 처리용 JSON 파일 이름(프로젝트 폴더 안). */
export function docPath(doc: Exclude<DocCode, "SB">): string {
  return DOC_FILE[doc];
}

/** 화면 파일 하나의 경로(프로젝트 폴더 안). */
export function screenPath(screenId: string): string {
  return `screens/${screenId}.json`;
}

/** 그 프로젝트에 **실제로 있는** 화면 파일의 ID. `ia.json`과 상관없이 폴더를 본다.
 *  아직 쓰지 않은 작업 단위의 화면은 여기에 없다(SCR-005-A02). */
export function screenFileIds(projectId: string): string[] {
  const head = `${PREFIX}${projectId}/screens/`;
  return allKeys()
    .filter((k) => k.startsWith(head) && /^SCR-\d{3}\.json$/.test(k.slice(head.length)))
    .map((k) => k.slice(head.length, -".json".length))
    .sort();
}

/** 문서의 항목 배열. 파일이 없거나 items가 없으면 빈 배열. */
export function items(projectId: string, doc: Exclude<DocCode, "SB">): Item[] {
  const data = read<{ items?: Item[] }>(projectId, DOC_FILE[doc]);
  return data?.items ?? [];
}

/** 화면 한 장. 없으면 null. */
export function screen(projectId: string, screenId: string): Screen | null {
  return read<Screen>(projectId, `screens/${screenId}.json`);
}

/** 그 프로젝트의 화면 ID 전부. `ia.json`에 적힌 순서를 따른다. */
export function screenIds(projectId: string): string[] {
  return items(projectId, "IA")
    .filter((x) => x.id.startsWith("SCR-"))
    .map((x) => x.id);
}

/** 화면 사이의 이동 하나. `ia.json`이 정한다. */
export interface Transition {
  /** 떠나는 화면. */
  from: string;
  /** 닿는 화면. */
  to: string;
  /** 사람이 하는 짓. `trigger`가 다르면 같은 곳으로 가도 다른 길이다. */
  trigger: string;
}

/** `ia.json`의 이동 전부. 화면 항목 안에 들어 있는 것을 펼친다.
 *
 * 라우팅을 거는 쪽(`src/screens/transitions.ts`)이 이것을 읽어 제가 건 길이
 * 저장소에 적힌 것과 같은지 스스로 맞대어 본다. 길을 여기서 만들지 않는다. */
export function transitions(projectId: string): Transition[] {
  return items(projectId, "IA").flatMap((s) =>
    ((s as { transitions?: { to: string; trigger: string }[] }).transitions ?? []).map((t) => ({
      from: s.id,
      to: t.to,
      trigger: t.trigger,
    })),
  );
}

/** 작업 단위 목록. `ia.json`의 `work_units`. */
export function workUnits(projectId: string): WorkUnit[] {
  const ia = read<{ work_units?: WorkUnit[] }>(projectId, "ia.json");
  return ia?.work_units ?? [];
}

/** 문서 상태. `_meta/status.json`. 뷰어는 이 값을 바꾸지 않는다(POL-002). */
export function status(projectId: string): StatusRow[] {
  const data = read<{ items?: StatusRow[] }>(projectId, "_meta/status.json");
  return data?.items ?? [];
}

/** viewer/blocks.json의 블록 한 줄. 07이 쓰고 뷰어는 읽기만 한다. */
export interface BlockRow {
  block_id: string;
  name?: string;
  version?: string;
  range?: string;
  /** `library`(라이브러리 블록) 또는 `request`(등록 요청 중인 프로젝트 블록). */
  source?: string;
  state?: string;
  areas?: string[];
  deprecated?: boolean;
  [key: string]: unknown;
}

/** 뷰어의 블록 목록. 없거나 깨졌으면 빈 배열. */
export function blockRows(): BlockRow[] {
  const r = parse(BLOCKS_KEY);
  if (!r.ok) return [];
  return ((r.data as { items?: BlockRow[] }).items ?? []).filter((x) => x && x.block_id);
}

/** 목록에 보일 만큼의 프로젝트 정보. */
export function projects(): ProjectSummary[] {
  return projectIds().map((id) => {
    const p = read<{ project_id?: string; title?: string }>(id, "project.json");
    return { id, title: p?.title ?? id, status: status(id) };
  });
}

/** 읽은 시점. POL-004가 화면에 함께 보이라고 정한 값이다.
 *
 * 데이터가 빌드할 때 묶여 들어오므로 "읽은 시점"은 곧 빌드 시점이다(파싱은 실행 중에
 * 하지만 글자는 빌드 때 것이다). 새로고침은
 * 페이지를 다시 불러 새 빌드를 받는 것을 뜻한다. 서버에서 다시 읽어 오는 것이 아니다. */
export const READ_AT: string = new Date(
  typeof __BUILT_AT__ === "string" ? __BUILT_AT__ : 0,
).toISOString();
