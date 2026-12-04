import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, within } from "@testing-library/react";
import { createMemoryRouter, MemoryRouter, Route, RouterProvider, Routes } from "react-router-dom";
import {
  __overrideForTest,
  __resetOverridesForTest,
  read,
  readError,
  readResult,
  repoPath,
  screen as loadScreen,
  screenIds,
} from "./load";
import { buildState } from "./screenState";
import { headerFiles, planAreas } from "./areaExtras";
import { ScreenView } from "../screens/ScreenView";
import { routes } from "../router";
import { LOST_SELECTION, NO_POLICY } from "../base/notices";

/* 구현 검증 0.3.0 8절 IQ-05 (1)·(5) — 읽기 실패와 빈 상태.
 *
 * 2026-12-04 사람이 정했다 — 깨진 JSON이면 '읽을 수 없습니다', 없는 파일이면 '읽지
 * 못했습니다'와 파일 경로를 화면에 글로 보인다. load.ts가 글자로 묶어 실행 중에
 * 풀므로 **빌드를 멈추지 않고** 두 경우를 만들 수 있다. 여기서는 묶여 들어온 글자를
 * 메모리에서만 갈아 끼운다(`__overrideForTest`). 저장소에는 아무것도 쓰지 않는다. */

const P = "ux-ai-studio";
const BROKEN = "{ 이것은 JSON이 아니다";

afterEach(() => __resetOverridesForTest());

function at(screenId: string, carry?: Record<string, unknown>) {
  const view = render(
    <MemoryRouter initialEntries={[{ pathname: `/${P}`, state: carry ?? null }]}>
      <Routes>
        <Route path=":projectId" element={<ScreenView screenId={screenId} />} />
      </Routes>
    </MemoryRouter>,
  );
  const node = (areaId: string) =>
    view.container.querySelector(`[data-area-id="${areaId}"]`) as HTMLElement;
  return { ...view, node };
}

describe("load — 깨진 것과 없는 것을 가른다", () => {
  it("깨진 JSON은 broken, 없는 파일은 missing이고 경로는 저장소 경로다", () => {
    __overrideForTest(P, "ia.json", BROKEN);
    expect(readResult(P, "ia.json")).toEqual({ ok: false, kind: "broken" });
    expect(read(P, "ia.json")).toBeNull();
    expect(readError(P, "ia.json")).toEqual({ kind: "broken", path: repoPath(P, "ia.json") });

    __overrideForTest(P, "ia.json", null);
    expect(readError(P, "ia.json")).toEqual({ kind: "missing", path: repoPath(P, "ia.json") });
  });

  it("빈 상태로 정해진 파일은 없어도 실패가 아니다. 깨진 것은 실패다", () => {
    __overrideForTest(P, "validation.json", null);
    expect(readError(P, "validation.json", true)).toBeNull();
    __overrideForTest(P, "validation.json", BROKEN);
    expect(readError(P, "validation.json", true)?.kind).toBe("broken");
  });

  it("갈아 끼운 것을 걷으면 저장소의 글자로 돌아온다", () => {
    __overrideForTest(P, "ia.json", BROKEN);
    __resetOverridesForTest();
    expect(readError(P, "ia.json")).toBeNull();
    expect(screenIds(P).length).toBeGreaterThan(0);
  });
});

describe("IQ-05 (1) — 읽기 실패를 화면에 글로 보인다", () => {
  it("SCR-004-A08: ia.json이 깨지면 '읽을 수 없습니다'와 경로, 범위는 '전체'", () => {
    __overrideForTest(P, "ia.json", BROKEN);
    const s = buildState(P, "SCR-004");
    expect([s.iaErrorKind, s.iaErrorPath]).toEqual(["broken", repoPath(P, "ia.json")]);
    expect(s.scopeId).toBe("전체");
    const v = at("SCR-004");
    expect(v.node("SCR-004-A08")).toHaveTextContent("읽을 수 없습니다");
    expect(v.node("SCR-004-A08")).toHaveTextContent(repoPath(P, "ia.json"));
    // 다이어그램은 플로우 JSON 그대로 그린다(A08 예외 6번).
    expect(v.node("SCR-004-A03")).not.toHaveAttribute("hidden");
  });

  it("SCR-004: ia.json이 없어도 주소가 생기고 A08에 '읽지 못했습니다'가 선다 (router)", () => {
    __overrideForTest(P, "ia.json", null);
    const r = createMemoryRouter(routes, { initialEntries: [`/${P}/SCR-004`] });
    const { container } = render(<RouterProvider router={r} />);
    const a08 = container.querySelector('[data-area-id="SCR-004-A08"]') as HTMLElement;
    expect(a08).not.toBeNull();
    expect(a08).toHaveTextContent("읽지 못했습니다");
    expect(a08).toHaveTextContent(repoPath(P, "ia.json"));
  });

  it("SCR-008-A02: ia.json을 읽지 못하면 칸마다 그 까닭과 경로가 서고 0을 만들지 않는다", () => {
    __overrideForTest(P, "ia.json", null);
    const v = at("SCR-008");
    const a02 = v.node("SCR-008-A02");
    expect(a02.querySelectorAll('[data-metric-reason="read-error"]')).toHaveLength(3);
    expect(a02).toHaveTextContent(repoPath(P, "ia.json"));
    // 지도 자리는 A07이 대신하고, 그 자리에 실패가 선다(A07 디스크립션 3번).
    expect(v.node("SCR-008-A03")).toHaveAttribute("hidden");
    expect(v.node("SCR-008-A07")).toHaveTextContent("읽지 못했습니다");
    for (const id of ["SCR-008-A04", "SCR-008-A05", "SCR-008-A06"]) {
      expect(v.node(id), id).toHaveTextContent("읽지 못했습니다");
    }
  });

  it("SCR-003: 문서가 깨지면 탭은 눌리고 목록 자리에 '읽을 수 없습니다'가 선다", () => {
    __overrideForTest(P, "requirements.json", BROKEN);
    const s = buildState(P, "SCR-003", { docCode: "REQ" });
    const tab = (s.docs as { id: string; disabled: boolean }[]).find((d) => d.id === "REQ")!;
    expect(tab.disabled).toBe(false);
    const v = at("SCR-003", { docCode: "REQ" });
    expect(v.node("SCR-003-A03")).toHaveAttribute("hidden");
    expect(v.node("SCR-003-A05")).toHaveTextContent("읽을 수 없습니다");
    expect(v.node("SCR-003-A05")).toHaveTextContent(repoPath(P, "requirements.json"));
  });

  it("SCR-003: 문서가 없으면 그 탭은 누를 수 없고 '읽지 못했습니다'와 경로가 선다", () => {
    __overrideForTest(P, "policies.json", null);
    const s = buildState(P, "SCR-003", { docCode: "POL" });
    expect((s.docs as { id: string; disabled: boolean }[]).find((d) => d.id === "POL")!.disabled).toBe(true);
    const v = at("SCR-003", { docCode: "POL" });
    expect(v.node("SCR-003-A05")).toHaveTextContent("읽지 못했습니다");
    expect(v.node("SCR-003-A05")).toHaveTextContent(repoPath(P, "policies.json"));
  });

  it("SCR-005: 화면 파일이 깨지면 A09가 대신 서고 A04~A06에도 그 까닭이 선다", () => {
    const sid = screenIds(P)[0];
    __overrideForTest(P, `screens/${sid}.json`, BROKEN);
    const v = at("SCR-005", { screenId: sid });
    expect(v.node("SCR-005-A03")).toHaveAttribute("hidden");
    expect(v.node("SCR-005-A09")).toHaveTextContent("읽을 수 없습니다");
    for (const id of ["SCR-005-A04", "SCR-005-A05", "SCR-005-A06"]) {
      expect(v.node(id), id).toHaveTextContent("읽을 수 없습니다");
    }
  });

  it("SCR-006: validation.json이 깨지면 A07 자리에 '읽을 수 없습니다', 없으면 '검증 결과가 없습니다'", () => {
    __overrideForTest(P, "validation.json", BROKEN);
    let v = at("SCR-006");
    expect(v.node("SCR-006-A07")).toHaveTextContent("읽을 수 없습니다");
    expect(v.node("SCR-006-A02")).toHaveAttribute("hidden");
    v.unmount();

    __overrideForTest(P, "validation.json", null);
    v = at("SCR-006");
    expect(v.node("SCR-006-A07")).toHaveTextContent("검증 결과가 없습니다");
    expect(v.node("SCR-006-A07")).not.toHaveTextContent("읽지 못했습니다");
  });

  it("SCR-007: changes.json이 깨지면 A06에 '읽을 수 없습니다', A02~A04는 숨는다", () => {
    __overrideForTest(P, "_meta/changes.json", BROKEN);
    const v = at("SCR-007");
    expect(v.node("SCR-007-A06")).toHaveTextContent("읽을 수 없습니다");
    for (const id of ["SCR-007-A02", "SCR-007-A03", "SCR-007-A04"]) {
      expect(v.node(id), id).toHaveAttribute("hidden");
    }
    // 고칠 곳 목록은 남는다(A06 디스크립션 3번).
    expect(v.node("SCR-007-A05")).not.toHaveAttribute("hidden");
  });

  it("SCR-002: status.json을 읽지 못하면 A03·A05에 그 까닭, changes.json이 깨지면 A07에", () => {
    __overrideForTest(P, "_meta/status.json", BROKEN);
    __overrideForTest(P, "_meta/changes.json", BROKEN);
    const v = at("SCR-002", { selectedStage: "requirements" });
    expect(v.node("SCR-002-A03")).toHaveTextContent("읽을 수 없습니다");
    expect(v.node("SCR-002-A05")).toHaveTextContent("읽을 수 없습니다");
    expect(v.node("SCR-002-A07")).toHaveTextContent("읽을 수 없습니다");
  });

  it("SCR-001-A02: status.json을 읽지 못한 프로젝트는 카드가 서고 진행 상태 자리에만 까닭", () => {
    __overrideForTest(P, "_meta/status.json", null);
    const v = at("SCR-001");
    const card = v.node("SCR-001-A02").querySelector(`[data-project-id="${P}"]`) as HTMLElement;
    expect(card).not.toBeNull();
    expect(card).toHaveTextContent("읽지 못했습니다");
    expect(card).toHaveTextContent(repoPath(P, "_meta/status.json"));
  });

  it("영역을 숨겨도 수와 차례는 화면 파일 그대로다 (POL-014)", () => {
    __overrideForTest(P, "ia.json", BROKEN);
    for (const id of ["SCR-004", "SCR-008"]) {
      const v = at(id);
      const drawn = [...v.container.querySelectorAll("[data-area-id]")].map((n) =>
        n.getAttribute("data-area-id"),
      );
      expect(drawn).toEqual(loadScreen(P, id)!.areas.map((a) => a.id));
      v.unmount();
    }
  });
});

describe("고른 것이 사라짐 · 묶음 글", () => {
  it("다시 읽은 파일에 고른 것이 없으면 그 글이 선다", () => {
    const cases: [string, Record<string, unknown>, string, string][] = [
      ["SCR-003", { docCode: "REQ", selectedItemId: "REQ-999" }, "SCR-003-A04", LOST_SELECTION["SCR-003"]],
      ["SCR-004", { selectedNodeId: "UF-999" }, "SCR-004-A04", LOST_SELECTION["SCR-004"]],
      ["SCR-005", { selectedAreaId: "SCR-001-A99" }, "SCR-005-A04", LOST_SELECTION["SCR-005"]],
      ["SCR-006", { selectedRuleId: "QA-99" }, "SCR-006-A04", LOST_SELECTION["SCR-006"]],
      ["SCR-007", { selectedChangeId: "CHG-999" }, "SCR-007-A04", LOST_SELECTION["SCR-007"]],
    ];
    for (const [sid, carry, areaId, text] of cases) {
      const v = at(sid, carry);
      expect(v.node(areaId), areaId).toHaveTextContent(text);
      v.unmount();
    }
  });

  it("SCR-005-A05: 영역에 걸린 정책이 없으면 정책 묶음 아래 '걸린 정책이 없습니다'", () => {
    const sid = screenIds(P)[0];
    const file = loadScreen(P, sid)!;
    const areas = file.areas.map((a, i) => (i === 0 ? { ...a, policies: [] } : a));
    __overrideForTest(P, `screens/${sid}.json`, JSON.stringify({ ...file, areas }));
    const v = at("SCR-005", { screenId: sid, selectedAreaId: areas[0].id });
    expect(within(v.node("SCR-005-A05")).getByText(NO_POLICY)).toBeInTheDocument();
  });

  it("SCR-006-A03: 파일에 줄이 없는 규칙은 판정 없이 서고 누를 수 없다", () => {
    const v0 = read<{ items: { rule: string }[] }>(P, "validation.json")!;
    __overrideForTest(
      P,
      "validation.json",
      JSON.stringify({ ...v0, items: v0.items.filter((r) => r.rule !== "QA-04") }),
    );
    const s = buildState(P, "SCR-006");
    const row = (s.rules as { id: string; verdict: unknown }[]).find((r) => r.id === "QA-04")!;
    expect(row.verdict).toBeNull();
    const v = at("SCR-006");
    const node = v.node("SCR-006-A03").querySelector('[data-item-id="QA-04"]')!;
    expect(node).toHaveTextContent("판정 없음");
    expect(node.tagName).not.toBe("BUTTON");
  });

  it("SCR-006-A02: QA-01에 metric이 없으면 '수치 없음'이고 다른 수치는 그대로", () => {
    const v0 = read<{ items: { rule: string; metric: unknown }[] }>(P, "validation.json")!;
    __overrideForTest(
      P,
      "validation.json",
      JSON.stringify({
        ...v0,
        items: v0.items.map((r) => (r.rule === "QA-01" ? { ...r, metric: null } : r)),
      }),
    );
    const v = at("SCR-006");
    const a02 = v.node("SCR-006-A02");
    expect(a02).toHaveTextContent("수치 없음");
    expect(a02.querySelectorAll("[data-metric]")).toHaveLength(3);
  });

  it("SCR-007-A04: 두 판정 밖의 것은 '알 수 없는 판정'으로 따로 선다", () => {
    const c = read<{ items: { change_id: string; impact: { item_id: string; verdict: string }[] }[] }>(
      P,
      "_meta/changes.json",
    )!;
    const first = c.items[0];
    const items = [
      { ...first, impact: [...first.impact, { item_id: "REQ-001", verdict: "모름" }] },
      ...c.items.slice(1),
    ];
    __overrideForTest(P, "_meta/changes.json", JSON.stringify({ ...c, items }));
    const v = at("SCR-007", { selectedChangeId: first.change_id });
    expect(v.node("SCR-007-A04")).toHaveTextContent("알 수 없는 판정");
  });

  it("SCR-002-A04: 작업 단위가 하나도 없으면 화면설계서 단계에 '작업 단위 없음'", () => {
    const ia = read<Record<string, unknown>>(P, "ia.json")!;
    __overrideForTest(P, "ia.json", JSON.stringify({ ...ia, work_units: [] }));
    const v = at("SCR-002");
    const step = v.node("SCR-002-A04").querySelector('[data-stage-id="screen"]')!;
    expect(step).toHaveTextContent("작업 단위 없음");
  });
});

describe("IQ-05 (5) — 빈 상태는 목록을 대신할 때만 선다", () => {
  it("지금 저장소에서는 빈 상태 일곱이 모두 숨는다", () => {
    const empties: [string, string][] = [
      ["SCR-001", "SCR-001-A03"],
      ["SCR-003", "SCR-003-A05"],
      ["SCR-004", "SCR-004-A06"],
      ["SCR-005", "SCR-005-A09"],
      ["SCR-006", "SCR-006-A07"],
      ["SCR-007", "SCR-007-A06"],
      ["SCR-008", "SCR-008-A07"],
    ];
    for (const [sid, areaId] of empties) {
      const plan = planAreas(P, sid, {}, buildState(P, sid));
      expect(plan.hidden.has(areaId), areaId).toBe(true);
      const v = at(sid);
      expect(v.node(areaId), areaId).toHaveAttribute("hidden");
      v.unmount();
    }
  });

  it("목록이 비면 빈 상태가 서고 목록은 숨는다 — 둘이 같이 보이지 않는다", () => {
    const ia = read<{ items: { id: string }[] }>(P, "ia.json")!;
    __overrideForTest(P, "ia.json", JSON.stringify({ ...ia, items: [] }));
    const v = at("SCR-008");
    expect(v.node("SCR-008-A03")).toHaveAttribute("hidden");
    expect(v.node("SCR-008-A07")).not.toHaveAttribute("hidden");
    expect(v.node("SCR-008-A07")).not.toHaveTextContent("읽지 못했습니다");
  });
});

/* RND-D12 닫힘 — 헤더(A01) 여덟의 예외 1·2번. 판단은 render.json RND-D22.
 * 헤더는 그 화면 A01 디스크립션이 이름을 댄 파일만 맡고, 넘기는 것은 missing뿐이다
 * (예외 2번 '항목 목록 자리에만'). */
describe("RND-D12 — 글로벌 헤더가 읽기 실패를 받는다", () => {
  const SCREENS = ["SCR-001", "SCR-002", "SCR-003", "SCR-004", "SCR-005", "SCR-006", "SCR-007", "SCR-008"];

  function a01(sid: string, ui: Record<string, unknown> = {}) {
    return planAreas(P, sid, ui, buildState(P, sid, ui)).extras[`${sid}-A01`] ?? {};
  }

  it("지금 저장소에서는 여덟 헤더 어디에도 넘기지 않는다", () => {
    for (const sid of SCREENS) {
      const x = a01(sid);
      expect("errorKind" in x, sid).toBe(false);
      expect("errorPath" in x, sid).toBe(false);
      const v = at(sid);
      expect(v.node(`${sid}-A01`), sid).not.toHaveTextContent("읽지 못했습니다");
      v.unmount();
    }
  });

  // 화면마다 헤더가 맡는 첫 파일을 없애면 타이틀 자리에 '읽지 못했습니다'와 그 경로.
  const firstFile: [string, string, Record<string, unknown>][] = [
    ["SCR-002", "project.json", {}],
    ["SCR-003", "_meta/status.json", { docCode: "REQ" }],
    ["SCR-004", "user-flow.json", {}],
    ["SCR-006", "project.json", {}],
    ["SCR-007", "project.json", {}],
    ["SCR-008", "ia.json", {}],
  ];
  for (const [sid, path, carry] of firstFile) {
    it(`${sid}-A01: ${path}이 없으면 타이틀 자리에 '읽지 못했습니다'와 경로, 나머지는 그대로`, () => {
      __overrideForTest(P, path, null);
      expect(a01(sid, carry)).toEqual({ errorKind: "missing", errorPath: repoPath(P, path) });
      const v = at(sid, carry);
      const h = v.node(`${sid}-A01`);
      expect(h).toHaveTextContent("읽지 못했습니다");
      expect(h).toHaveTextContent(repoPath(P, path));
      expect(within(h).getByRole("button", { name: "뒤로가기" })).toBeInTheDocument();
      expect(within(h).getByRole("button", { name: "새로고침" })).toBeInTheDocument();
    });
  }

  it("SCR-003-A01: 지금 문서의 JSON이 없으면 그 경로, 화면설계서 탭은 status.json만 본다", () => {
    __overrideForTest(P, "policies.json", null);
    expect(a01("SCR-003", { docCode: "POL" }).errorPath).toBe(repoPath(P, "policies.json"));
    expect(headerFiles("SCR-003", { docCode: "SB" }, {})).toEqual([{ path: "_meta/status.json" }]);
    expect("errorKind" in a01("SCR-003", { docCode: "SB" })).toBe(false);
  });

  it("SCR-004-A01: 워크 플로우 탭이면 workflow.json을 맡는다", () => {
    __overrideForTest(P, "workflow.json", null);
    expect("errorKind" in a01("SCR-004", { flowKind: "user" })).toBe(false);
    expect(a01("SCR-004", { flowKind: "work" }).errorPath).toBe(repoPath(P, "workflow.json"));
  });

  it("SCR-005-A01: 지금 보는 화면 파일이 없으면 그 경로", () => {
    const sid = screenIds(P)[0];
    __overrideForTest(P, `screens/${sid}.json`, null);
    const x = a01("SCR-005", { screenId: sid });
    expect(x).toEqual({ errorKind: "missing", errorPath: repoPath(P, `screens/${sid}.json`) });
    const v = at("SCR-005", { screenId: sid });
    expect(v.node("SCR-005-A01")).toHaveTextContent("읽지 못했습니다");
  });

  it("둘이 없으면 디스크립션 차례의 첫 파일 하나만 (SCR-002: project.json 먼저)", () => {
    __overrideForTest(P, "project.json", null);
    __overrideForTest(P, "_meta/status.json", null);
    expect(a01("SCR-002").errorPath).toBe(repoPath(P, "project.json"));
    __resetOverridesForTest();
    __overrideForTest(P, "_meta/status.json", null);
    expect(a01("SCR-002").errorPath).toBe(repoPath(P, "_meta/status.json"));
  });

  it("깨진 JSON(broken)은 헤더에 넘기지 않는다 — 예외 2번 '항목 목록 자리에만'", () => {
    __overrideForTest(P, "ia.json", BROKEN);
    expect("errorKind" in a01("SCR-008")).toBe(false);
    const v = at("SCR-008");
    expect(v.node("SCR-008-A01")).not.toHaveTextContent("읽을 수 없습니다");
    expect(v.node("SCR-008-A01")).toHaveTextContent("정보 구조도 지도");
    expect(v.node("SCR-008-A07")).toHaveTextContent("읽을 수 없습니다");
    v.unmount();

    __overrideForTest(P, "project.json", BROKEN);
    for (const sid of ["SCR-002", "SCR-006", "SCR-007"]) {
      expect("errorKind" in a01(sid), sid).toBe(false);
    }
  });

  it("없는 것이 빈 상태인 파일은 헤더에도 실패가 아니다 (RND-D14)", () => {
    __overrideForTest(P, "validation.json", null);
    __overrideForTest(P, "_meta/changes.json", null);
    expect("errorKind" in a01("SCR-006")).toBe(false);
    expect("errorKind" in a01("SCR-007")).toBe(false);
  });

  it("SCR-001-A01은 파일을 맡지 않는다 — 프로젝트의 실패는 카드 자리에", () => {
    expect(headerFiles("SCR-001", {}, {})).toEqual([]);
    __overrideForTest(P, "project.json", null);
    __overrideForTest(P, "_meta/status.json", null);
    expect("errorKind" in a01("SCR-001")).toBe(false);
  });

  it("새로고침은 errorKind를 바꾸지 않는다 — '다시 읽지 못했습니다'와 따로 선다", () => {
    __overrideForTest(P, "ia.json", null);
    const v = at("SCR-008");
    const h = v.node("SCR-008-A01");
    fireEvent.click(within(h).getByRole("button", { name: "새로고침" }));
    const after = v.node("SCR-008-A01");
    expect(after).toHaveTextContent("읽지 못했습니다");
    expect(after).toHaveTextContent(repoPath(P, "ia.json"));
    expect(after).not.toHaveTextContent("다시 읽지 못했습니다");
  });
});
