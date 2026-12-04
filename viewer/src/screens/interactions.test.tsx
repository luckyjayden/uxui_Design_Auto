import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen as query, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ScreenView } from "./ScreenView";
import { DECIDED_HANDLERS, wire } from "./transitions";
import {
  __overrideForTest,
  __resetOverridesForTest,
  blockRows,
  read,
  screen as loadScreen,
  screenFileIds,
  status,
  workUnits,
} from "../data/load";
import { blockGroups, buildState } from "../data/screenState";
import { LINK_UNAVAILABLE } from "../base/notices";
import { REF_GROUP_LABEL } from "../blocks/RefList/RefList";
import { __setExportDepsForTest, EXPORT_STATE } from "../render/exporter";

/* 구현 검증 0.3.0 7절 IQ-04 — 인터랙션을 화면에서 실제로 눌러 본다.
 *
 *   (가) 블록에는 핸들러가 있는데 아무도 주지 않던 열 건 → 08의 WIRING(2026-12-04 결정)
 *   (나) screenState.ts가 상수를 넣던 여섯 → 저장소에서 읽은 값
 *   (다) 내보내기 여섯 → BLK-0003 onPrimaryAction · BRQ-0010 onRetry
 *
 * 값은 저장소에서 읽어 맞댄다. 시험에 수를 박지 않는다(REQ-020). */

const P = "ux-ai-studio";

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
  return { ...view, node, area: (areaId: string) => within(node(areaId)) };
}

afterEach(() => {
  __resetOverridesForTest();
  __setExportDepsForTest(null);
});

/* ---------------------------------------------------------------- (가) */

describe("IQ-04 (가) — 핸들러를 WIRING으로 채운다", () => {
  it("SCR-001: 검색어를 치면 A02가 실제로 걸러지고, 남는 것이 없으면 A03이 대신 선다", () => {
    const v = at("SCR-001");
    const input = v.area("SCR-001-A01").getByRole("searchbox");
    expect(v.node("SCR-001-A02").querySelectorAll("[data-project-id]")).toHaveLength(1);
    expect(v.node("SCR-001-A03")).toHaveAttribute("hidden");

    fireEvent.change(input, { target: { value: "없는-이름" } });
    // 검색 결과가 없으면 A02 대신 A03이 '검색 결과가 없습니다'로 선다(A03 예외).
    expect(v.node("SCR-001-A02")).toHaveAttribute("hidden");
    expect(v.node("SCR-001-A03")).not.toHaveAttribute("hidden");
    expect(v.node("SCR-001-A03")).toHaveTextContent("검색 결과가 없습니다");

    fireEvent.change(input, { target: { value: P.slice(0, 4) } });
    expect(v.node("SCR-001-A02")).not.toHaveAttribute("hidden");
    expect(v.node("SCR-001-A02").querySelectorAll("[data-project-id]")).toHaveLength(1);
  });

  it("SCR-002-A02: 기다리는 일이 둘 이상이면 '나머지 보기'로 펼친다", () => {
    // 상태 파일을 메모리에서만 바꿔 두 단계가 사람을 기다리게 한다.
    const file = read<{ items: { doc: string; state: string; pr: number | null }[] }>(
      P,
      "_meta/status.json",
    )!;
    const items = file.items.map((r) =>
      r.doc === "POL" || r.doc === "IA" ? { ...r, state: "검토 필요", pr: null } : r,
    );
    __overrideForTest(P, "_meta/status.json", JSON.stringify({ ...file, items }));

    const v = at("SCR-002");
    const a02 = v.node("SCR-002-A02");
    expect(a02).not.toHaveAttribute("hidden");
    const more = within(a02).getByRole("button", { name: /1건 더/ });
    fireEvent.click(more);
    expect(within(a02).getByText("정보 구조도의 확인을 기다립니다")).toBeInTheDocument();
    // PR 번호가 없으니 링크 자리에 그 까닭이 선다(A02 예외).
    expect(within(a02).getAllByText(LINK_UNAVAILABLE.prNotOpen).length).toBeGreaterThan(0);
  });

  it("SCR-002-A02: 기다리는 일이 없으면 줄 자체를 보이지 않는다", () => {
    const waiting = status(P).some((r) => r.state === "검토 필요" && ["REQ", "POL", "UF", "WF", "IA", "QA"].includes(r.doc));
    const v = at("SCR-002");
    if (!waiting) expect(v.node("SCR-002-A02")).toHaveAttribute("hidden");
  });

  it("SCR-002-A03: 수치 셋이 서고 누르면 그 수치에 든 첫 단계가 A05에 선다 (RND-D1)", () => {
    const v = at("SCR-002");
    const a03 = v.node("SCR-002-A03");
    expect(a03).not.toHaveTextContent("셀 수 있는 것이 없습니다");
    const buttons = within(a03).getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("data-metric"))).toEqual([
      "끝난 단계",
      "검토 중 단계",
      "만들어진 문서",
    ]);
    fireEvent.click(buttons[0]);
    // 끝난 단계의 첫째는 프로젝트 정의서다(project.json의 confirmed).
    expect(v.node("SCR-002-A05")).toHaveTextContent("프로젝트 정의서");
  });

  it("SCR-002-A04: 플로우 단계와 화면설계서 단계를 펼친다 (RND-D3)", () => {
    const v = at("SCR-002");
    const a04 = v.node("SCR-002-A04");
    fireEvent.click(a04.querySelector('[data-stage-id="flow"]')!);
    expect(within(a04).getByText("유저 플로우")).toBeInTheDocument();
    expect(within(a04).getByText("워크 플로우")).toBeInTheDocument();

    // 화면설계서 단계는 작업 단위마다 상태를 따로 갖고 펼치면 그것이 나온다.
    fireEvent.click(a04.querySelector('[data-stage-id="screen"]')!);
    for (const u of workUnits(P)) {
      expect(within(a04).getByText(`${u.id} ${u.title}`)).toBeInTheDocument();
    }
  });

  it("SCR-006-A02: 수치를 누르면 첫 규칙이 골라지고 A03·A04가 따른다", () => {
    const v = at("SCR-006");
    fireEvent.click(within(v.node("SCR-006-A02")).getByRole("button", { name: /실패한 규칙/ }));
    const failed = buildState(P, "SCR-006").rules as { id: string; verdict: string }[];
    const first = failed.find((r) => r.verdict === "실패")!.id;
    const row = v.node("SCR-006-A03").querySelector(`[data-item-id="${first}"]`)!;
    expect(row.className).toMatch(/selected/);
    expect(v.node("SCR-006-A04")).toHaveTextContent(first);
  });

  it("SCR-007-A02: 수치를 누르면 그 판정이 든 첫 변경이 골라지고 A03이 따른다", () => {
    const v = at("SCR-007");
    fireEvent.click(within(v.node("SCR-007-A02")).getByRole("button", { name: /^변경/ }));
    const changes = buildState(P, "SCR-007").changes as { id: string }[];
    const row = v.node("SCR-007-A03").querySelector(`[data-item-id="${changes[0].id}"]`)!;
    expect(row.className).toMatch(/selected/);
  });

  it("결정된 핸들러는 영역마다 적힌 이름뿐이고 모두 함수다", () => {
    const nav = { projectId: P, screenId: "", ui: {}, go: () => {}, set: () => {} };
    for (const [areaId, names] of Object.entries(DECIDED_HANDLERS)) {
      const sid = areaId.slice(0, 7);
      const area = loadScreen(P, sid)!.areas.find((a) => a.id === areaId)!;
      const over = wire(area, { ...nav, screenId: sid })!;
      for (const n of names.filter((x) => x.startsWith("on"))) {
        expect(typeof over[n], `${areaId}.${n}`).toBe("function");
      }
    }
  });
});

/* ---------------------------------------------------------------- (나) */

describe("IQ-04 (나) — 상수 여섯을 저장소의 값으로", () => {
  it("SCR-003 visitedTrail: 참조를 따라 같은 화면 안에서 옮기면 자취가 쌓인다", () => {
    const set = vi.fn();
    const area = loadScreen(P, "SCR-003")!.areas.find((a) => a.id === "SCR-003-A04")!;
    const over = wire(area, {
      projectId: P,
      screenId: "SCR-003",
      ui: { visitedTrail: ["POL-005"] },
      go: () => {},
      set,
    })!;
    (over.onSelect as (id: string) => void)("REQ-002");
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ selectedItemId: "REQ-002", visitedTrail: ["POL-005", "REQ-002"] }),
    );
    expect(buildState(P, "SCR-003", { visitedTrail: ["A", "B"] }).visitedTrail).toEqual(["A", "B"]);
  });

  it("SCR-006 ruleLinks: 고른 규칙의 링크 둘이 서고 담당이 비면 그 까닭이 선다", () => {
    const rules = buildState(P, "SCR-006").rules as { id: string }[];
    for (const r of rules) {
      const s = buildState(P, "SCR-006", { selectedRuleId: r.id });
      const links = s.ruleLinks as { label: string; disabledMessage: string }[];
      expect(links.map((l) => l.label)).toEqual(["담당 에이전트에게 다시 요청", "PR 보기"]);
      const owner = (read<{ items: { rule: string; owner_agent: string | null }[] }>(P, "validation.json")!
        .items.find((x) => x.rule === r.id)?.owner_agent) ?? null;
      expect(links[0].disabledMessage).toBe(owner ? LINK_UNAVAILABLE.noLink : LINK_UNAVAILABLE.noOwner);
    }
    expect(buildState(P, "SCR-006").ruleLinks).toEqual([]);
  });

  it("SCR-005 블록 묶음: blocks.json의 source로 가르고 없는 ID는 '알 수 없는 블록'이다", () => {
    const rows = new Map(blockRows().map((b) => [b.block_id, b]));
    const sid = screenFileIds(P)[0];
    const s = buildState(P, "SCR-005", { screenId: sid });
    const lib = (s.libraryBlocks as { items: { id: string }[] }).items;
    const req = (s.requestedBlocks as { items: { id: string }[] }).items;
    for (const b of lib) expect(rows.get(b.id)?.source).toBe("library");
    for (const b of req) expect(rows.get(b.id)?.source).toBe("request");
    expect((s.unknownBlocks as { label: string }).label).toBe(REF_GROUP_LABEL.unknownBlock);

    // 화면 파일 하나에 어디에도 없는 블록을 끼우면 그것만 '알 수 없는 블록'으로 간다.
    const file = loadScreen(P, sid)!;
    const areas = file.areas.map((a, i) =>
      i === 1 ? { ...a, block: { id: "BRQ-9999", version: "^0" } } : a,
    );
    __overrideForTest(P, `screens/${sid}.json`, JSON.stringify({ ...file, areas }));
    const t = buildState(P, "SCR-005", { screenId: sid });
    expect((t.unknownBlocks as { items: { id: string }[] }).items.map((x) => x.id)).toEqual([
      "BRQ-9999",
    ]);
  });

  it("SCR-006-A06: QA-07 줄이 있으면 화면이 쓴 블록 전부를 셋으로 가른다", () => {
    const s = buildState(P, "SCR-006");
    const all = screenFileIds(P).flatMap((id) => loadScreen(P, id)!.areas);
    const g = blockGroups(all);
    expect((s.libraryBlocks as { items: unknown[] }).items).toEqual(g.library);
    expect((s.requestedBlocks as { items: unknown[] }).items).toEqual(g.requested);
    expect((s.unknownBlocks as { items: unknown[] }).items).toEqual(g.unknown);
    expect(g.library.length + g.requested.length + g.unknown.length).toBe(
      new Set(all.map((a) => a.block.id)).size,
    );

    // QA-07 줄이 없으면 묶음 셋을 비우고 '검증 결과가 없습니다'(A06 예외).
    const v = read<{ items: { rule: string }[] }>(P, "validation.json")!;
    __overrideForTest(
      P,
      "validation.json",
      JSON.stringify({ ...v, items: v.items.filter((r) => r.rule !== "QA-07") }),
    );
    const view = at("SCR-006");
    expect(view.node("SCR-006-A06")).toHaveTextContent("검증 결과가 없습니다");
  });

  it("SCR-008: 고른 화면 카드의 누를 수 없는 링크에 까닭이 선다", () => {
    const missing = workUnits(P)
      .flatMap((u) => u.screens)
      .find((id) => !screenFileIds(P).includes(id));
    if (!missing) return; // 지금 저장소에는 화면 파일이 모두 있다
    const v = at("SCR-008", { selectedScreenId: missing });
    expect(v.node("SCR-008-A04")).toHaveTextContent(LINK_UNAVAILABLE.notCreated);
  });
});

/* ---------------------------------------------------------------- (다) */

describe("IQ-04 (다) — 내보내기", () => {
  const shot = { dataUrl: "data:image/png;base64,AAAA", width: 10, height: 10 };

  it("SCR-004: 누르기 전에는 상태 줄이 없고, 누르면 내보내는 중 → 내려받음", async () => {
    let finish!: () => void;
    const saved: string[] = [];
    __setExportDepsForTest({
      capture: () => new Promise((ok) => (finish = () => ok(shot))),
      save: (_d, name) => saved.push(name),
    });
    const v = at("SCR-004");
    expect(v.node("SCR-004-A07")).toHaveAttribute("hidden");

    fireEvent.click(within(v.node("SCR-004-A05")).getByRole("button", { name: /PNG/ }));
    expect(v.node("SCR-004-A07")).not.toHaveAttribute("hidden");
    expect(v.node("SCR-004-A07")).toHaveTextContent("내보내는 중");
    // 내보내는 동안 단추는 '로딩'이라 다시 누를 수 없다.
    expect(within(v.node("SCR-004-A05")).getByRole("button", { name: /PNG/ })).toBeDisabled();

    await act(async () => finish());
    await waitFor(() => expect(v.node("SCR-004-A07")).toHaveTextContent("내보냈습니다"));
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatch(/\.png$/);
  });

  it("SCR-004: 실패하면 '내보내지 못했습니다'와 '다시 시도'가 서고 다시 돌린다", async () => {
    let calls = 0;
    __setExportDepsForTest({
      capture: async () => {
        calls += 1;
        if (calls === 1) throw new Error("캔버스 없음");
        return shot;
      },
      save: () => {},
    });
    const v = at("SCR-004");
    fireEvent.click(within(v.node("SCR-004-A05")).getByRole("button", { name: /PNG/ }));
    await waitFor(() => expect(v.node("SCR-004-A07")).toHaveTextContent("내보내지 못했습니다"));
    fireEvent.click(within(v.node("SCR-004-A07")).getByRole("button", { name: /다시 시도/ }));
    await waitFor(() => expect(v.node("SCR-004-A07")).toHaveTextContent("내보냈습니다"));
    expect(calls).toBe(2);
  });

  it("SCR-004: 워크 플로우 탭에서는 PNG 내보내기를 보이지 않는다", () => {
    const v = at("SCR-004", { flowKind: "work" });
    expect(v.node("SCR-004-A05")).toHaveAttribute("hidden");
    expect(v.node("SCR-004-A07")).toHaveAttribute("hidden");
  });

  it("SCR-005: PPTX를 누르면 화면 파일마다 한 장을 찍어 내려받는다", async () => {
    const screens: string[] = [];
    const names: string[] = [];
    __setExportDepsForTest({
      captureScreen: async (_p, sid) => {
        screens.push(sid);
        return shot;
      },
      makePptx: async () => new Blob(["pptx"]),
      save: (_d, name) => names.push(name),
    });
    const v = at("SCR-005");
    expect(v.node("SCR-005-A08")).toHaveAttribute("hidden");
    fireEvent.click(within(v.node("SCR-005-A07")).getByRole("button", { name: /PPTX/ }));
    await waitFor(() => expect(v.node("SCR-005-A08")).toHaveTextContent("내보냈습니다"));
    expect(screens).toEqual(
      screenFileIds(P).filter((id) => loadScreen(P, id)),
    );
    expect(names[0]).toMatch(/\.pptx$/);
  });

  it("SCR-005: 묶다가 실패하면 '내보내지 못했습니다'와 '다시 시도'", async () => {
    __setExportDepsForTest({
      captureScreen: async () => shot,
      makePptx: async () => {
        throw new Error("묶지 못함");
      },
      save: () => {},
    });
    const v = at("SCR-005");
    fireEvent.click(within(v.node("SCR-005-A07")).getByRole("button", { name: /PPTX/ }));
    await waitFor(() => expect(v.node("SCR-005-A08")).toHaveTextContent("내보내지 못했습니다"));
    expect(within(v.node("SCR-005-A08")).getByRole("button", { name: /다시 시도/ })).toBeInTheDocument();
    expect(query.queryByText(EXPORT_STATE.done)).not.toBeInTheDocument();
  });
});
