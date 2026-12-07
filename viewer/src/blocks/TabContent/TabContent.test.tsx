import { describe, expect, it, vi } from "vitest";
import { render, screen as query, fireEvent } from "@testing-library/react";
import { TabContent, TAB_ACTION_UNAVAILABLE } from "./TabContent";
import { screen as loadScreen } from "../../data/load";

/* BLK-0020 2.2.0이 SCR-003-A02의 디스크립션·인터랙션·예외대로 도는지 본다.
 * 탭 액션 슬롯(BRQ-0019)이 이번 판에서 더해진 자리다. 화면설계서가 구현 명세다.
 * 2.1.0에서 있던 탭·배지·비활성 시험은 blocks.test.tsx에 그대로 있다. */

const areaOf = (scr: string) =>
  loadScreen("ux-ai-studio", scr)!.areas.find((a) => a.block.id === "BLK-0020")!;

const a02 = areaOf("SCR-003");

const DOCS = [
  { id: "REQ", label: "요구사항 정의서", state: "승인" },
  { id: "POL", label: "정책서", state: "검토 필요" },
  { id: "IA", label: "정보 구조도", state: "검토 필요" },
];

describe("BLK-0020 — 설계가 적은 props를 그대로 받는다 (POL-026)", () => {
  it("세 영역이 주는 props 키를 모으면 다섯이고 모두 컴포넌트의 prop이다", () => {
    const keys = new Set<string>();
    for (const scr of ["SCR-003", "SCR-004", "SCR-005"]) {
      Object.keys(areaOf(scr).props).forEach((k) => keys.add(k));
    }
    expect([...keys].sort()).toEqual([
      "activeTabId", "onTabAction", "onTabChange", "tabAction", "tabs",
    ]);
  });

  it("탭 액션은 SCR-003-A02만 쓴다 — SCR-004-A02·SCR-005-A02는 주지 않는다", () => {
    expect(a02.props.tabAction).toBe("구조로 보기");
    expect("tabAction" in areaOf("SCR-004").props).toBe(false);
    expect("tabAction" in areaOf("SCR-005").props).toBe(false);
  });
});

describe("BLK-0020 — 탭 액션 슬롯 (BRQ-0019, SCR-003-A02)", () => {
  it("정보 구조도 탭이 활성이면 탭 띠에 '구조로 보기'를 함께 보인다", () => {
    render(
      <TabContent tabs={DOCS} activeTabId="IA" tabAction={a02.props.tabAction as string}
        onTabAction={() => {}} />,
    );
    expect(query.getByRole("button", { name: "구조로 보기" })).toBeEnabled();
    expect(query.queryByText(TAB_ACTION_UNAVAILABLE)).not.toBeInTheDocument();
  });

  it("'구조로 보기'를 누르면 onTabAction이 불린다 — 지도로 가는 자리", () => {
    const onTabAction = vi.fn();
    const onTabChange = vi.fn();
    render(
      <TabContent tabs={DOCS} activeTabId="IA" onTabChange={onTabChange}
        tabAction="구조로 보기" onTabAction={onTabAction} />,
    );
    fireEvent.click(query.getByRole("button", { name: "구조로 보기" }));
    expect(onTabAction).toHaveBeenCalledTimes(1);
    expect(onTabChange).not.toHaveBeenCalled(); // 탭을 바꾸는 일이 아니다
  });

  it("탭 액션은 탭이 아니다 — 탭 목록 밖에 놓이고 탭 수를 늘리지 않는다", () => {
    render(<TabContent tabs={DOCS} activeTabId="IA" tabAction="구조로 보기" onTabAction={() => {}} />);
    expect(query.getAllByRole("tab")).toHaveLength(3);
    expect(query.getByRole("tablist")).not.toContainElement(
      query.getByRole("button", { name: "구조로 보기" }),
    );
  });

  it("예외: 지도를 두지 않은 문서에서는 '구조로 보기'를 보이지 않는다", () => {
    // 08은 요구사항·정책서 탭에서 tabAction을 비워 넘긴다.
    const { rerender } = render(<TabContent tabs={DOCS} activeTabId="REQ" tabAction={undefined} />);
    expect(query.queryByText("구조로 보기")).not.toBeInTheDocument();
    rerender(<TabContent tabs={DOCS} activeTabId="POL" tabAction={null} />);
    expect(query.queryByText("구조로 보기")).not.toBeInTheDocument();
    // 탭은 그대로 선다.
    expect(query.getAllByRole("tab")).toHaveLength(3);
  });

  it("예외: ia.json이 아직 없으면 누를 수 없게 두고 '아직 만들어지지 않았습니다'를 보인다", () => {
    expect(a02.exceptions.some((e) => e.includes(`'${TAB_ACTION_UNAVAILABLE}'`))).toBe(true);
    // 08은 지도가 없으면 글만 넘기고 핸들러를 비운다.
    render(<TabContent tabs={DOCS} activeTabId="IA" tabAction="구조로 보기" />);
    const action = query.getByRole("button", { name: "구조로 보기" });
    expect(action).toBeDisabled();
    expect(query.getByText("아직 만들어지지 않았습니다")).toBeInTheDocument();
    fireEvent.click(action); // 눌러도 아무 데도 가지 않는다
  });

  it("탭이 하나도 없으면 탭 액션도 두지 않고 빈 말만 보인다", () => {
    render(<TabContent tabs={[]} tabAction="구조로 보기" onTabAction={() => {}} />);
    expect(query.getByText("볼 수 있는 것이 없습니다")).toBeInTheDocument();
    expect(query.queryByText("구조로 보기")).not.toBeInTheDocument();
  });

  it("탭 액션을 주지 않으면 2.1.0과 같다 — SCR-004-A02·SCR-005-A02", () => {
    render(<TabContent tabs={DOCS} activeTabId="REQ" />);
    expect(query.queryAllByRole("button").filter((b) => b.getAttribute("role") !== "tab"))
      .toHaveLength(0);
  });
});
