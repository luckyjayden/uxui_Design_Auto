import { describe, expect, it, vi } from "vitest";
import { render, screen as query, fireEvent, within } from "@testing-library/react";
import { WorkUnitList, type WorkUnit, type WorkUnitListProps } from "./WorkUnitList";
import { ScreenChip } from "../../base/ScreenChip/ScreenChip";
import { screen as loadScreen } from "../../data/load";
import { buildState } from "../../data/screenState";

/* BRQ-0018이 SCR-008-A06의 디스크립션·인터랙션·예외대로 도는지 본다.
 * 화면설계서가 구현 명세다. */

const a06 = loadScreen("ux-ai-studio", "SCR-008")!.areas.find(
  (a) => a.id === "SCR-008-A06",
)!;

/** 시안 19:1058이 그린 묶음 다섯. 값은 `ia.json`과 `_meta/status.json`의 것이다. */
const UNITS: WorkUnit[] = [
  {
    id: "WU-001",
    title: "프로젝트와 진행 현황",
    state: "검토 필요",
    screens: [
      { id: "SCR-001", title: "프로젝트 목록" },
      { id: "SCR-002", title: "프로젝트 진행 현황" },
    ],
  },
  {
    id: "WU-002",
    title: "문서와 플로우 보기",
    state: "검토 필요",
    screens: [
      { id: "SCR-003", title: "문서 보기" },
      { id: "SCR-004", title: "플로우 미리보기" },
    ],
  },
  {
    id: "WU-003",
    title: "화면설계서 보기",
    state: "승인",
    screens: [{ id: "SCR-005", title: "화면설계서 뷰어" }],
  },
  {
    id: "WU-004",
    title: "검증과 변경 영향",
    state: "승인",
    screens: [
      { id: "SCR-006", title: "검증 결과 점검" },
      { id: "SCR-007", title: "변경 영향 점검" },
    ],
  },
  {
    id: "WU-005",
    title: "정보 구조도 지도",
    state: "생성 중",
    screens: [{ id: "SCR-008", title: "정보 구조도 지도" }],
  },
];

const row = (unitId: string) =>
  document.querySelector(`[data-unit-id="${unitId}"]`) as HTMLElement;

describe("BRQ-0018 작업 단위 묶음 목록 — 설계가 적은 props를 그대로 받는다 (POL-026)", () => {
  it("SCR-008-A06의 props 키 여덟이 컴포넌트의 prop 이름과 글자 그대로 같다", () => {
    // keyof로 묶어 두어 컴포넌트가 이 이름을 받지 않으면 tsc -b가 먼저 깨진다.
    // selectedScreenId는 PR #33(f98cc4a)이 설계에 넣은 것이다.
    const names: (keyof WorkUnitListProps)[] = [
      "emptyMessage",
      "onOpenFlow",
      "onSelectScreen",
      "onSelectUnit",
      "showStatus",
      "selectedUnitId",
      "selectedScreenId",
      "units",
    ];
    expect(Object.keys(a06.props).sort()).toEqual([...names].sort());
  });

  it("이 블록을 쓰는 영역은 SCR-008-A06 하나다", () => {
    const used: string[] = [];
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const s = loadScreen("ux-ai-studio", `SCR-00${n}`);
      for (const a of s?.areas ?? []) {
        if (a.block.id === "BRQ-0018") used.push(a.id);
      }
    }
    expect(used).toEqual(["SCR-008-A06"]);
  });

  it("08이 세운 workUnits의 모양을 그대로 받아 그린다", () => {
    const state = buildState("ux-ai-studio", "SCR-008") as { workUnits: WorkUnit[] };
    render(<WorkUnitList units={state.workUnits} showStatus />);
    // 묶음도 화면도 블록이 세지 않는다. 받은 것이 그대로 선다(REQ-020).
    expect(document.querySelectorAll("[data-unit-id]")).toHaveLength(
      state.workUnits.length,
    );
    for (const u of state.workUnits) {
      expect(within(row(u.id)).getByText(u.id)).toBeInTheDocument();
    }
  });
});

describe("BRQ-0018 작업 단위 묶음 목록 — 늘어놓기", () => {
  it("받은 차례 그대로 늘어놓는다. 다시 정렬하지 않는다 (POL-009)", () => {
    render(<WorkUnitList units={UNITS} showStatus />);
    const ids = [...document.querySelectorAll("[data-unit-id]")].map((el) =>
      el.getAttribute("data-unit-id"),
    );
    expect(ids).toEqual(["WU-001", "WU-002", "WU-003", "WU-004", "WU-005"]);
  });

  it("묶음 머리에 ID 배지·이름·상태 배지가 서고 아래에 속한 화면이 선다", () => {
    render(<WorkUnitList units={UNITS} showStatus />);
    const first = row("WU-001");
    expect(within(first).getByText("WU-001")).toBeInTheDocument();
    expect(within(first).getByText("프로젝트와 진행 현황")).toBeInTheDocument();
    expect(within(first).getByText("검토 필요")).toBeInTheDocument();
    const chips = within(first).getAllByRole("button", { pressed: false });
    expect(chips.map((c) => c.getAttribute("data-screen-id")).filter(Boolean)).toEqual([
      "SCR-001",
      "SCR-002",
    ]);
  });

  it("속한 화면의 차례도 묶음이 적어 둔 그대로다", () => {
    render(<WorkUnitList units={UNITS} />);
    const ids = [...document.querySelectorAll("[data-screen-id]")].map((el) =>
      el.getAttribute("data-screen-id"),
    );
    expect(ids).toEqual([
      "SCR-001",
      "SCR-002",
      "SCR-003",
      "SCR-004",
      "SCR-005",
      "SCR-006",
      "SCR-007",
      "SCR-008",
    ]);
  });

  it("묶음마다 '이 묶음의 유저 플로우 보기'가 한 줄씩 선다", () => {
    render(<WorkUnitList units={UNITS} />);
    expect(query.getAllByText("이 묶음의 유저 플로우 보기")).toHaveLength(5);
  });
});

describe("BRQ-0018 작업 단위 묶음 목록 — 상태 배지 (POL-005)", () => {
  it("showStatus면 묶음마다 상태를 글자로 적는다", () => {
    render(<WorkUnitList units={UNITS} showStatus />);
    expect(query.getAllByText("검토 필요")).toHaveLength(2);
    expect(query.getAllByText("승인")).toHaveLength(2);
    expect(query.getByText("생성 중")).toBeInTheDocument();
  });

  it("showStatus가 거짓이면 배지를 두지 않는다", () => {
    render(<WorkUnitList units={UNITS} />);
    expect(query.queryByText("검토 필요")).not.toBeInTheDocument();
    expect(query.queryByText("승인")).not.toBeInTheDocument();
  });

  it("상태 파일에 그 묶음의 줄이 없으면 '대기'로 보인다 (예외 3번)", () => {
    render(
      <WorkUnitList units={[{ id: "WU-009", title: "줄이 없는 묶음" }]} showStatus />,
    );
    expect(query.getByText("대기")).toBeInTheDocument();
  });

  it("다섯 값에 없는 상태는 '알 수 없음'으로 구분해 보인다 (예외 4번)", () => {
    render(
      <WorkUnitList
        units={[{ id: "WU-009", title: "이상한 묶음", state: "다 됨" }]}
        showStatus
      />,
    );
    const badge = query.getByText("다 됨");
    // Base/Badge의 '알 수 없음' 꼴이다. 다섯 값의 어느 색도 쓰지 않는다.
    expect(badge.className).toContain("unknown");
  });

  it("묶음 한 줄에 상태 하나다. 뒤처진 쪽을 고르지 않는다 (POL-006 밖)", () => {
    render(<WorkUnitList units={UNITS} showStatus />);
    // 다섯 묶음에 배지 다섯. 묶어서 하나로 접지 않는다.
    expect(
      [...document.querySelectorAll("[data-unit-id]")].map(
        (el) => within(el as HTMLElement).getAllByText(/검토 필요|승인|생성 중/).length,
      ),
    ).toEqual([1, 1, 1, 1, 1]);
  });
});

describe("BRQ-0018 작업 단위 묶음 목록 — 누르는 자리 셋", () => {
  it("머리를 누르면 그 묶음 ID로 onSelectUnit을 부른다", () => {
    const onSelectUnit = vi.fn();
    render(<WorkUnitList units={UNITS} showStatus onSelectUnit={onSelectUnit} />);
    fireEvent.click(within(row("WU-002")).getByText("문서와 플로우 보기"));
    expect(onSelectUnit).toHaveBeenCalledWith("WU-002");
  });

  it("화면 칩을 누르면 그 화면 ID로 onSelectScreen을 부른다. 묶음은 고르지 않는다", () => {
    const onSelectScreen = vi.fn();
    const onSelectUnit = vi.fn();
    const onOpenFlow = vi.fn();
    render(
      <WorkUnitList
        units={UNITS}
        onSelectScreen={onSelectScreen}
        onSelectUnit={onSelectUnit}
        onOpenFlow={onOpenFlow}
      />,
    );
    fireEvent.click(document.querySelector('[data-screen-id="SCR-003"]')!);
    expect(onSelectScreen).toHaveBeenCalledWith("SCR-003");
    // 화면을 옮기지 않는다. 새 이동이 생기지 않는다(디스크립션 5번).
    expect(onSelectUnit).not.toHaveBeenCalled();
    expect(onOpenFlow).not.toHaveBeenCalled();
  });

  it("'이 묶음의 유저 플로우 보기'를 누르면 그 묶음 ID로 onOpenFlow를 부른다", () => {
    const onOpenFlow = vi.fn();
    render(<WorkUnitList units={UNITS} onOpenFlow={onOpenFlow} />);
    fireEvent.click(
      within(row("WU-005")).getByRole("button", { name: /이 묶음의 유저 플로우 보기/ }),
    );
    expect(onOpenFlow).toHaveBeenCalledWith("WU-005");
  });

  it("핸들러가 없어도 눌러서 죽지 않는다. 길을 만들어 내지도 않는다 (POL-011)", () => {
    render(<WorkUnitList units={UNITS} showStatus />);
    expect(() => {
      fireEvent.click(within(row("WU-001")).getByText("프로젝트와 진행 현황"));
      fireEvent.click(document.querySelector('[data-screen-id="SCR-001"]')!);
      fireEvent.click(
        within(row("WU-001")).getByRole("button", { name: /이 묶음의 유저 플로우 보기/ }),
      );
    }).not.toThrow();
    // 바깥으로 나가는 링크를 두지 않는다. 나가는 길은 08이 건다.
    expect(document.querySelectorAll("a")).toHaveLength(0);
  });
});

describe("BRQ-0018 작업 단위 묶음 목록 — 고른 것", () => {
  it("고른 묶음 하나만 aria-pressed다. 색으로만 알리지 않는다", () => {
    render(<WorkUnitList units={UNITS} selectedUnitId="WU-003" showStatus />);
    const pressed = query
      .getAllByRole("button", { pressed: true })
      .filter((b) => !b.hasAttribute("data-screen-id"));
    expect(pressed).toHaveLength(1);
    expect(within(row("WU-003")).getByText("화면설계서 보기")).toBeInTheDocument();
    expect(row("WU-003").className).toContain("picked");
  });

  it("고른 묶음이 없으면 아무 줄도 고른 꼴이 아니다", () => {
    render(<WorkUnitList units={UNITS} />);
    expect(query.queryAllByRole("button", { pressed: true })).toHaveLength(0);
  });

  it("selectedScreenId(제안)를 주면 그 화면 칩이 고른 꼴이 된다", () => {
    render(<WorkUnitList units={UNITS} selectedScreenId="SCR-004" />);
    const chip = document.querySelector('[data-screen-id="SCR-004"]')!;
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(
      document.querySelector('[data-screen-id="SCR-003"]'),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("08이 아직 넘기지 않으면 어느 칩도 고른 꼴이 되지 않는다", () => {
    render(<WorkUnitList units={UNITS} />);
    for (const chip of document.querySelectorAll("[data-screen-id]")) {
      expect(chip).toHaveAttribute("aria-pressed", "false");
    }
  });
});

describe("BRQ-0018 작업 단위 묶음 목록 — 예외", () => {
  it("작업 단위가 하나도 없으면 '작업 단위가 없습니다'를 보인다 (예외 8번)", () => {
    render(<WorkUnitList units={[]} emptyMessage={a06.props.emptyMessage as string} />);
    expect(query.getByText("작업 단위가 없습니다")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-unit-id]")).toHaveLength(0);
    expect(query.queryByRole("button")).not.toBeInTheDocument();
  });

  it("속한 화면이 없으면 '속한 화면이 없습니다'를 보인다 (예외 9번)", () => {
    render(
      <WorkUnitList units={[{ id: "WU-009", title: "빈 묶음", state: "대기", screens: [] }]} />,
    );
    expect(query.getByText("속한 화면이 없습니다")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-screen-id]")).toHaveLength(0);
  });

  it("속한 화면이 없어도 '이 묶음의 유저 플로우 보기'는 그대로 누를 수 있다 (예외 9번)", () => {
    const onOpenFlow = vi.fn();
    render(
      <WorkUnitList
        units={[{ id: "WU-009", title: "빈 묶음", screens: [] }]}
        onOpenFlow={onOpenFlow}
      />,
    );
    const flow = query.getByRole("button", { name: /이 묶음의 유저 플로우 보기/ });
    expect(flow).not.toBeDisabled();
    fireEvent.click(flow);
    expect(onOpenFlow).toHaveBeenCalledWith("WU-009");
  });

  it("`items`에 없는 화면은 끊긴 참조로 보인다 (POL-011)", () => {
    render(
      <WorkUnitList
        units={[
          {
            id: "WU-009",
            title: "끊긴 묶음",
            screens: [{ id: "SCR-099", broken: true }],
          },
        ]}
      />,
    );
    const chip = document.querySelector('[data-screen-id="SCR-099"]')!;
    expect(within(chip as HTMLElement).getByText("SCR-099").className).toContain("broken");
  });

  it("이름이 없는 화면도 ID만으로 선다. 이름을 지어내지 않는다 (POL-004)", () => {
    render(
      <WorkUnitList units={[{ id: "WU-009", screens: [{ id: "SCR-099" }] }]} />,
    );
    expect(query.getByText("SCR-099")).toBeInTheDocument();
  });
});

describe("Base/ScreenChip — 18:1066", () => {
  it("State=Default는 고른 꼴이 아니다 (18:1058)", () => {
    render(<ScreenChip screenId="SCR-003" title="문서 보기" />);
    const chip = query.getByRole("button");
    expect(chip).toHaveAttribute("aria-pressed", "false");
    expect(chip.className).not.toContain("selected");
    expect(within(chip).getByText("SCR-003")).toBeInTheDocument();
    expect(within(chip).getByText("문서 보기")).toBeInTheDocument();
  });

  it("State=Selected는 aria-pressed로도 알린다 (18:1062)", () => {
    render(<ScreenChip screenId="SCR-003" title="문서 보기" selected />);
    const chip = query.getByRole("button");
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(chip.className).toContain("selected");
  });

  it("누르면 onSelect를 부른다. 링크가 아니라 버튼이다", () => {
    const onSelect = vi.fn();
    render(<ScreenChip screenId="SCR-003" title="문서 보기" onSelect={onSelect} />);
    fireEvent.click(query.getByRole("button"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll("a")).toHaveLength(0);
  });
});
