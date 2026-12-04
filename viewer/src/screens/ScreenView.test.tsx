import { describe, expect, it } from "vitest";
import { render, screen as query } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ScreenView } from "./ScreenView";
import { repoPath, screen as loadScreen, screenIds, transitions, workUnits } from "../data/load";
import { buildState } from "../data/screenState";
import { lookup } from "../render/blockRegistry";
import { resolveProps } from "../render/resolveProps";
import { DECIDED_HANDLERS, HOPS, wire } from "./transitions";
import { EXTRA_PROPS, planAreas } from "../data/areaExtras";

/* 맞댈 수는 **저장소에서 센다.** 시험에 수를 박아 두면 ia.json이 바뀌었을 때
 * 거짓으로 통과한다(REQ-020). 모두 data/load.ts 하나를 거쳐 읽는다(DEV 9절). */
const P = "ux-ai-studio";
const SCREENS = screenIds(P).length;
const TRANSITIONS = transitions(P).length;
const UNITS = workUnits(P).length;
const UNIT_SCREENS = workUnits(P).reduce((n, u) => n + (u.screens ?? []).length, 0);

function at(screenId: string, carry?: Record<string, unknown>) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: "/ux-ai-studio", state: carry ?? null }]}>
      <Routes>
        <Route path=":projectId" element={<ScreenView screenId={screenId} />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ScreenView — 렌더러를 부르는 껍데기", () => {
  it("화면 이름은 헤더가 보인다. 제목을 두 번 두지 않는다", () => {
    const { container } = at("SCR-005");
    // 설계상 화면 이름은 BLK-0001 헤더의 title 자리다. ScreenView가 따로
    // 제목을 두지 않는다. 와이어프레임이 다른 화면의 헤더를 그리므로
    // 제목 자리를 h1으로 두면 겹친다.
    expect(container.querySelectorAll("h1")).toHaveLength(0);
    expect(container.querySelector("header")).toHaveTextContent("화면설계서");
  });

  it("진짜 화면이므로 미리보기 장치를 보이지 않는다", () => {
    at("SCR-001");
    // 영역 ID 배지도 인터랙션 버튼도 없다. 그것은 와이어프레임의 것이다.
    expect(query.queryByText("SCR-001-A01")).not.toBeInTheDocument();
    expect(query.queryByRole("button", { name: /글로벌 헤더/ })).not.toBeInTheDocument();
  });

  it("블록이 다 있으면 안내도 남은 수도 보이지 않는다", () => {
    at("SCR-001");
    const n = loadScreen("ux-ai-studio", "SCR-001")!.areas.filter(
      (a) => !lookup(a.block.id),
    ).length;
    expect(n).toBe(0); // SCR-001의 영역 넷은 블록이 다 있다
    expect(query.queryAllByText("블록을 그리지 못했습니다")).toHaveLength(0);
    expect(query.queryByText(/블록이 아직 없습니다/)).not.toBeInTheDocument();
  });

  it("SCR-005의 A03은 와이어프레임이라 그 안에서만 장치가 켜진다", () => {
    const { container } = at("SCR-005");
    const a03 = container.querySelector('[data-area-id="SCR-005-A03"]')!;
    expect(a03).toHaveAttribute("data-rendered", "true");
    // 바깥(진짜 화면)에는 영역 머리가 없다
    expect(query.queryByText("SCR-005-A01")).not.toBeInTheDocument();
  });

  it("영역을 하나도 빠뜨리지 않는다", () => {
    const { container } = at("SCR-007");
    expect(container.querySelectorAll("[data-area-id]")).toHaveLength(
      loadScreen("ux-ai-studio", "SCR-007")!.areas.length,
    );
  });

  it("없는 화면은 죽지 않고 안내를 보인다", () => {
    at("SCR-999");
    expect(query.getByText(/읽지 못했습니다/)).toBeInTheDocument();
  });
});

/* viewer/render.json이 화면마다 무엇을 그렸고 무엇을 비웠다고 적는다.
 * 그 줄이 참인지는 여기서 본다. 적은 것과 그린 것이 다르면 render.json이 거짓이다. */
describe("render.json이 적을 것 — 화면 여덟 장을 실제로 그려 센다", () => {
  it("영역의 수와 차례가 화면 파일과 같다 (POL-014)", () => {
    for (const id of screenIds("ux-ai-studio")) {
      const { container, unmount } = at(id);
      const drawn = [...container.querySelectorAll("[data-area-id]")]
        // 안쪽 와이어프레임이 그리는 것은 **다른 화면**의 영역이라 세지 않는다.
        .filter((n) => n.getAttribute("data-area-id")!.startsWith(id))
        .map((n) => n.getAttribute("data-area-id"));
      expect(drawn, id).toEqual(loadScreen("ux-ai-studio", id)!.areas.map((a) => a.id));
      unmount();
    }
  });

  it("못 그린 영역은 render.json의 areas_unrendered와 글자까지 같다", () => {
    const drawn: string[] = [];
    for (const id of screenIds("ux-ai-studio")) {
      const { container, unmount } = at(id);
      for (const n of container.querySelectorAll('[data-rendered="false"]')) {
        drawn.push(n.getAttribute("data-area-id")!);
      }
      unmount();
    }
    // viewer/render.json의 areas_unrendered가 여덟 장 모두 비어 있다.
    // 07이 BRQ-0020·0018·0017을 만들어 마지막 셋이 메워졌다. 블록이 모자라
    // 못 그린 자리가 다시 생기면 이 줄이 그것을 집어낸다.
    expect(drawn).toEqual([]);
  });

  /* 레지스트리에 줄만 넣고 '섰다'고 적지 않는다. 마지막으로 메운 세 자리가
   * **저장소의 값으로** 그려지는지 여기서 센다. 수는 모두 ia.json의 것이고
   * 시험에 박아 둔 것이 아니다(REQ-020). */
  it("마지막 세 자리가 저장소의 값으로 선다 — SCR-004-A08·SCR-008-A03·A06", () => {
    const map = at("SCR-008");
    // A03 화면 지도. 카드는 ia.json의 화면 수, 선은 transitions의 수다.
    const a03 = map.container.querySelector('[data-area-id="SCR-008-A03"]')!;
    expect(a03).toHaveAttribute("data-rendered", "true");
    expect(a03.querySelectorAll("[data-screen-node]")).toHaveLength(SCREENS);
    // 같은 짝이라도 trigger가 다르면 선을 따로 긋는다. 묶지 않는다.
    expect(a03.querySelectorAll("[data-edge]").length).toBe(TRANSITIONS);

    // A06 작업 단위 묶음 목록. 묶음 수와 속한 화면 칩의 수가 ia.json 그대로다.
    const a06 = map.container.querySelector('[data-area-id="SCR-008-A06"]')!;
    expect(a06).toHaveAttribute("data-rendered", "true");
    expect(a06.querySelectorAll("[data-unit-id]")).toHaveLength(UNITS);
    expect(a06.querySelectorAll("[data-screen-id]")).toHaveLength(UNIT_SCREENS);
    map.unmount();

    // A08 범위 고르개. 묶음 다섯에 '전체'가 하나 더 붙는다(R7).
    const flow = at("SCR-004");
    const a08 = flow.container.querySelector('[data-area-id="SCR-004-A08"]')!;
    expect(a08).toHaveAttribute("data-rendered", "true");
    expect(a08.querySelectorAll("[data-scope-label]")).toHaveLength(UNITS + 1);
    expect(a08.querySelector('[data-scope-label="전체"]')).toBeInTheDocument();
    flow.unmount();
  });

  /* 경계는 하나다. **블록에 가는 prop은 화면 파일의 `props`에 적힌 것뿐이다.**
   *
   * PR #33으로 07이 제안했던 다섯(errorPath·errorKind·highlightGroupTitle·
   * emptyDescription·selectedScreenId)이 화면설계서의 props가 되었다. 이제 그것은
   * 설계가 준 값이라 08이 넘겨야 하고, 설계에 여전히 없는 것(ScreenMap의
   * `showBoundaryTags`)은 08이 지어 넣지 않는다(POL-026). 어느 쪽인지는 시험에
   * 박지 않고 화면 파일에서 읽는다 — 설계가 바뀌면 경계도 따라 옮겨 간다. */
  it("블록에 가는 prop은 화면 파일의 props뿐이다 — 08이 지어 넣지 않는다 (POL-026)", () => {
    const nav = { projectId: P, screenId: "", ui: {}, go: () => {}, set: () => {} };
    for (const sid of screenIds(P)) {
      const data = loadScreen(P, sid)!;
      const state = buildState(P, sid);
      for (const area of data.areas) {
        const designed = Object.keys(area.props).sort();
        // resolveProps가 내는 키는 설계의 키와 하나도 다르지 않다
        expect(Object.keys(resolveProps(area.props, state, () => {})).sort(), area.id).toEqual(
          designed,
        );
        // 이동을 거는 쪽이 덧씌우는 키는 설계의 props이거나, ia.json의 이동 한 줄이
        // 누르는 자리로 정한 prop이다(HOPS는 transitions.test가 ia.json과 글자로 맞댄다).
        // 머리의 `onBack`처럼 props에 없는 콜백 자리가 뒤의 것이다. 값을 싣는 prop은
        // 이 길로 들어오지 않는다.
        const routed = HOPS.filter((h) => h.area === area.id).map((h) => h.prop);
        // 2026-12-04 사람 결정 — 화면 props에 없는 핸들러는 08의 WIRING이 채운다.
        // 그 이름은 DECIDED_HANDLERS에 영역마다 적혀 있고 그 밖은 들어오지 않는다.
        const decided = DECIDED_HANDLERS[area.id] ?? [];
        const over = Object.keys(wire(area, { ...nav, screenId: sid }) ?? {});
        for (const k of over) {
          expect([...designed, ...routed, ...decided], `${area.id}.${k}`).toContain(k);
        }
        // 예외가 서는 자리(읽기 실패·고른 것이 사라짐·링크 까닭 …)는 07이 블록에 만들고
        // '08이 넘긴다'고 적은 이름뿐이다(data/areaExtras.ts EXTRA_PROPS).
        const extra = Object.keys(planAreas(P, sid, {}, state).extras[area.id] ?? {});
        for (const k of extra) {
          expect([...EXTRA_PROPS], `${area.id}.${k}`).toContain(k);
        }
      }
    }
    // 설계에 없는 것은 지금도 없다. 꺼진 채라 지도에 경계 꼬리표가 하나도 없다.
    const a03 = loadScreen(P, "SCR-008")!.areas.find((a) => a.id === "SCR-008-A03")!;
    expect(Object.keys(a03.props)).not.toContain("showBoundaryTags");
    const { container } = at("SCR-008");
    expect(container.querySelectorAll("[data-boundary-tag]")).toHaveLength(0);
  });

  /* 설계가 준 다섯이 화면 파일에서 블록까지 실제로 가는지 그려서 본다.
   * 값은 모두 저장소에서 읽은 것과 맞댄다. */
  it("설계가 준 prop 다섯이 블록까지 간다 — SCR-004-A08·SCR-008-A03·A06", () => {
    const propsOf = (sid: string, aid: string) =>
      loadScreen(P, sid)!.areas.find((a) => a.id === aid)!.props;

    // SCR-008-A06 selectedScreenId: 지도에서 고른 화면이 묶음 안에서도 고른 꼴이다.
    expect(propsOf("SCR-008", "SCR-008-A06").selectedScreenId).toBe("selectedScreenId");
    const picked = screenIds(P)[2];
    const map = at("SCR-008", { selectedScreenId: picked });
    const a06 = map.container.querySelector('[data-area-id="SCR-008-A06"]')!;
    const pressed = [...a06.querySelectorAll('[data-screen-id][aria-pressed="true"]')].map((n) =>
      n.getAttribute("data-screen-id"),
    );
    expect(pressed).toEqual([picked]);
    map.unmount();

    // SCR-008-A03 highlightGroupTitle: 고른 묶음의 이름표가 ID와 work_units 제목이다.
    expect(propsOf("SCR-008", "SCR-008-A03").highlightGroupTitle).toBe("selectedUnitTitle");
    const unit = workUnits(P)[0];
    const grouped = at("SCR-008", { selectedUnitId: unit.id });
    const box = grouped.container.querySelector(
      `[data-area-id="SCR-008-A03"] [data-group-box="${unit.id}"]`,
    )!;
    expect(box).toHaveTextContent(`${unit.id} ${unit.title}`);
    grouped.unmount();
    // 고른 묶음이 없으면 이름도 없다. 지어내지 않는다.
    expect(buildState(P, "SCR-008").selectedUnitTitle).toBeNull();

    // SCR-008-A03 emptyDescription: 글자 그대로의 값이라 그대로 넘어간다.
    // 지금 저장소에는 화면이 있어 빈 상태가 서지 않으므로 넘기는 값까지만 본다.
    const a03props = propsOf("SCR-008", "SCR-008-A03");
    expect(typeof a03props.emptyDescription).toBe("string");
    expect(resolveProps(a03props, buildState(P, "SCR-008")).emptyDescription).toBe(
      a03props.emptyDescription,
    );

    // SCR-004-A08 errorPath·errorKind: ia.json을 읽었으므로 둘 다 null이고
    // 고르개에 오류 줄이 서지 않는다. 경로를 지어내지 않는다(POL-004).
    const a08props = propsOf("SCR-004", "SCR-004-A08");
    expect([a08props.errorPath, a08props.errorKind]).toEqual(["iaErrorPath", "iaErrorKind"]);
    const resolved = resolveProps(a08props, buildState(P, "SCR-004"));
    expect([resolved.errorPath, resolved.errorKind]).toEqual([null, null]);
    const flow = at("SCR-004");
    const a08 = flow.container.querySelector('[data-area-id="SCR-004-A08"]')!;
    expect(a08).not.toHaveTextContent("읽지 못했습니다");
    flow.unmount();
  });

  /* ia.json이 없는 프로젝트에서는 그 파일의 저장소 경로가 '읽지 못했다'로 선다.
   * 화면 파일은 ux-ai-studio의 것을 쓰고 상태만 없는 프로젝트에서 만든다. */
  it("ia.json을 읽지 못하면 A08에 '읽지 못했습니다'와 그 파일 경로가 선다 (예외 6번)", () => {
    const state = buildState("no-such-project", "SCR-004");
    expect(state.iaErrorPath).toBe(repoPath("no-such-project", "ia.json"));
    expect(state.iaErrorKind).toBe("missing");
    // 묶음이 없으므로 범위는 '전체'다(예외 6번).
    expect(state.scopeId).toBe("전체");
    const a08 = loadScreen(P, "SCR-004")!.areas.find((a) => a.id === "SCR-004-A08")!;
    const Block = lookup(a08.block.id)!;
    const { container } = render(<Block {...resolveProps(a08.props, state)} />);
    expect(container).toHaveTextContent("읽지 못했습니다");
    expect(container).toHaveTextContent(repoPath("no-such-project", "ia.json"));
  });

  /* 영역 여덟이 모두 선다. 오류 경계가 그 자리를 지키는지는
   * src/render/AreaSlot.test.tsx가 던지는 블록을 끼워 본다. */
  it("SCR-008의 영역 여덟이 차례대로 모두 선다", () => {
    const { container } = at("SCR-008");
    const areas = loadScreen("ux-ai-studio", "SCR-008")!.areas.map((a) => a.id);
    const all = [...container.querySelectorAll("[data-area-id]")].map((n) =>
      n.getAttribute("data-area-id"),
    );
    expect(all).toEqual(areas);
    const standing = [...container.querySelectorAll('[data-rendered="true"]')];
    expect(standing).toHaveLength(areas.length);
  });
});
