import { describe, expect, it, vi } from "vitest";
import { render, screen as query, fireEvent } from "@testing-library/react";
import { ScopePicker, ALL_SCOPE, type ScopePickerProps } from "./ScopePicker";
import { ScopeChip } from "../../base/ScopeChip/ScopeChip";
import { screen as loadScreen } from "../../data/load";

/* BRQ-0020이 SCR-004-A08의 디스크립션·인터랙션·예외대로 도는지 본다.
 * 화면설계서가 구현 명세다. */

const a08 = loadScreen("ux-ai-studio", "SCR-004")!.areas.find(
  (a) => a.id === "SCR-004-A08",
)!;

/** ia.json이 정한 묶음 다섯과 끝의 '전체'. 수는 flow_scope.counts에서 온 값이다. */
const SCOPES = [
  { id: "WU-001", label: "프로젝트와 진행 현황", count: 16 },
  { id: "WU-002", label: "문서와 플로우 보기", count: 13 },
  { id: "WU-003", label: "화면설계서 보기", count: 8 },
  { id: "WU-004", label: "검증과 변경 영향", count: 7 },
  { id: "WU-005", label: "정보 구조도 지도", count: 4 },
  { id: ALL_SCOPE, label: ALL_SCOPE, count: 47 },
];

describe("BRQ-0020 범위 고르개 — 설계가 적은 props를 그대로 받는다 (POL-026)", () => {
  it("SCR-004-A08의 props 키 일곱이 컴포넌트의 prop 이름과 글자 그대로 같다", () => {
    // keyof로 묶어 두어 컴포넌트가 이 이름을 받지 않으면 tsc -b가 먼저 깨진다.
    // errorPath·errorKind는 PR #33(d56bb8a)이 설계에 넣은 둘이다.
    const names: (keyof ScopePickerProps)[] = [
      "activeScopeId",
      "emptyMessage",
      "errorKind",
      "errorPath",
      "onScopeChange",
      "scopes",
      "showCounts",
    ];
    expect(Object.keys(a08.props).sort()).toEqual([...names].sort());
  });

  it("이 블록을 쓰는 영역은 SCR-004-A08 하나다", () => {
    const used: string[] = [];
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const s = loadScreen("ux-ai-studio", `SCR-00${n}`);
      for (const a of s?.areas ?? []) {
        if (a.block.id === "BRQ-0020") used.push(a.id);
      }
    }
    expect(used).toEqual(["SCR-004-A08"]);
  });
});

describe("BRQ-0020 범위 고르개 — 늘어놓기", () => {
  it("ia.json이 적은 차례 그대로 늘어놓고 '전체'가 끝에 선다 (R7·R8)", () => {
    const { container } = render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" />);
    const labels = [...container.querySelectorAll("[data-scope-label]")].map(
      (el) => el.getAttribute("data-scope-label"),
    );
    expect(labels).toEqual([
      "프로젝트와 진행 현황",
      "문서와 플로우 보기",
      "화면설계서 보기",
      "검증과 변경 영향",
      "정보 구조도 지도",
      "전체",
    ]);
  });

  it("showCounts면 flow_scope에 적힌 수를 그대로 보인다. 뷰어가 세지 않는다 (REQ-020)", () => {
    render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" showCounts />);
    for (const n of ["16", "13", "8", "7", "4", "47"]) {
      expect(query.getByText(n)).toBeInTheDocument();
    }
  });

  it("showCounts가 거짓이면 수를 보이지 않는다", () => {
    render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" />);
    expect(query.queryByText("16")).not.toBeInTheDocument();
    expect(query.queryByText("47")).not.toBeInTheDocument();
  });

  it("수가 없는 묶음은 0을 지어내지 않는다", () => {
    render(
      <ScopePicker
        scopes={[{ id: "WU-006", label: "수가 없는 묶음", count: null }]}
        showCounts
      />,
    );
    expect(query.getByText("수가 없는 묶음")).toBeInTheDocument();
    expect(query.queryByText("0")).not.toBeInTheDocument();
  });

  it("단계가 하나도 없는 묶음도 목록에 둔다", () => {
    render(
      <ScopePicker scopes={[...SCOPES, { id: "WU-006", label: "빈 묶음", count: 0 }]} showCounts />,
    );
    expect(query.getByText("빈 묶음")).toBeInTheDocument();
    expect(query.getByText("0")).toBeInTheDocument();
  });
});

describe("BRQ-0020 범위 고르개 — 시안의 모양 (19:1028 · 19:1049)", () => {
  it("'보는 범위'가 숨은 레이블이 아니라 보이는 글자로 선다", () => {
    render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" />);
    expect(query.getByText("보는 범위")).toBeInTheDocument();
  });

  it("보이는 글자로 두어도 radiogroup의 접근 이름이 '보는 범위'로 남는다", () => {
    render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" />);
    expect(query.getByRole("radiogroup", { name: "보는 범위" })).toBeInTheDocument();
  });

  it("레이블을 둘 그려도 접근 이름이 서로 섞이지 않는다", () => {
    render(
      <>
        <ScopePicker scopes={SCOPES} activeScopeId="WU-001" />
        <ScopePicker scopes={SCOPES} activeScopeId="WU-002" />
      </>,
    );
    const groups = query.getAllByRole("radiogroup", { name: "보는 범위" });
    expect(groups).toHaveLength(2);
    const ids = groups.map((g) => g.getAttribute("aria-labelledby"));
    expect(new Set(ids).size).toBe(2);
  });

  it("'전체' 칩 바로 앞에 세로 구분선이 하나 선다", () => {
    const { container } = render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" />);
    const marks = [...container.querySelectorAll("[aria-hidden='true']")];
    expect(marks).toHaveLength(1);
    expect(marks[0].nextElementSibling).toHaveAttribute("data-scope-label", "전체");
  });

  it("'전체'가 없으면 구분선도 긋지 않는다", () => {
    const { container } = render(
      <ScopePicker scopes={SCOPES.slice(0, 5)} activeScopeId="WU-001" />,
    );
    expect(container.querySelectorAll("[aria-hidden='true']")).toHaveLength(0);
  });

  it("빈 상태의 차례가 '보는 범위' → 빈 안내 → '전체' 칩이다", () => {
    const { container } = render(
      <ScopePicker
        scopes={[{ id: ALL_SCOPE, label: ALL_SCOPE, count: 47 }]}
        activeScopeId={ALL_SCOPE}
        emptyMessage={a08.props.emptyMessage as string}
        showCounts
      />,
    );
    const seen = [...container.querySelectorAll("span, [data-scope-label]")]
      .map((el) => el.textContent?.trim())
      .filter((t) => t === "보는 범위" || t === "작업 단위가 없습니다" || t === "전체");
    expect(seen.slice(0, 3)).toEqual(["보는 범위", "작업 단위가 없습니다", "전체"]);
  });

  it("묶음이 있으면 빈 안내 자리가 비고 칩 묶음이 레이블 바로 뒤에 온다", () => {
    const { container } = render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" />);
    const bar = container.firstElementChild!;
    expect(bar.children[0].textContent).toBe("보는 범위");
    expect(bar.children[1].getAttribute("role")).toBe("radiogroup");
  });
});

describe("BRQ-0020 범위 고르개 — 고르기", () => {
  it("고른 칩 하나만 aria-checked다. 색으로만 알리지 않는다", () => {
    render(<ScopePicker scopes={SCOPES} activeScopeId="WU-002" />);
    const checked = query.getAllByRole("radio", { checked: true });
    expect(checked).toHaveLength(1);
    expect(checked[0]).toHaveAttribute("data-scope-label", "문서와 플로우 보기");
  });

  it("범위를 고르면 그 ID로 onScopeChange를 부른다", () => {
    const onScopeChange = vi.fn();
    render(
      <ScopePicker scopes={SCOPES} activeScopeId="WU-001" onScopeChange={onScopeChange} />,
    );
    fireEvent.click(query.getByText("화면설계서 보기"));
    expect(onScopeChange).toHaveBeenCalledWith("WU-003");
  });

  it("'전체'를 고르면 ALL_SCOPE가 그대로 올라간다 (R7)", () => {
    const onScopeChange = vi.fn();
    render(
      <ScopePicker scopes={SCOPES} activeScopeId="WU-001" onScopeChange={onScopeChange} />,
    );
    fireEvent.click(query.getByText(ALL_SCOPE));
    expect(onScopeChange).toHaveBeenCalledWith("전체");
  });

  it("onScopeChange가 없어도 눌러서 터지지 않는다", () => {
    render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" />);
    expect(() => fireEvent.click(query.getByText("정보 구조도 지도"))).not.toThrow();
  });
});

describe("BRQ-0020 범위 고르개 — 예외", () => {
  it("작업 단위가 하나도 없으면 '작업 단위가 없습니다'를 보이고 '전체'만 남긴다", () => {
    render(
      <ScopePicker
        scopes={[{ id: ALL_SCOPE, label: ALL_SCOPE, count: 47 }]}
        activeScopeId={ALL_SCOPE}
        emptyMessage={a08.props.emptyMessage as string}
      />,
    );
    expect(query.getByText("작업 단위가 없습니다")).toBeInTheDocument();
    const chips = query.getAllByRole("radio");
    expect(chips).toHaveLength(1);
    expect(chips[0]).toHaveAttribute("data-scope-label", "전체");
  });

  it("묶음을 지어내지 않는다 — 목록이 비면 칩이 하나도 서지 않는다", () => {
    render(<ScopePicker scopes={[]} emptyMessage="작업 단위가 없습니다" />);
    expect(query.queryAllByRole("radio")).toHaveLength(0);
    expect(query.getByText("작업 단위가 없습니다")).toBeInTheDocument();
  });

  it("묶음이 하나라도 있으면 빈 안내를 보이지 않는다", () => {
    render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" />);
    expect(query.queryByText("작업 단위가 없습니다")).not.toBeInTheDocument();
  });

  it("ia.json을 읽지 못하면 '읽지 못했습니다'와 파일 경로를 보인다", () => {
    render(
      <ScopePicker
        scopes={[{ id: ALL_SCOPE, label: ALL_SCOPE }]}
        activeScopeId={ALL_SCOPE}
        errorPath="projects/ux-ai-studio/ia.json"
      />,
    );
    expect(query.getByText("읽지 못했습니다")).toBeInTheDocument();
    expect(query.getByText("projects/ux-ai-studio/ia.json")).toBeInTheDocument();
  });

  it("ia.json이 깨져 있으면 '읽을 수 없습니다'를 보인다. 읽지 못한 것과 섞지 않는다", () => {
    render(
      <ScopePicker
        scopes={[{ id: ALL_SCOPE, label: ALL_SCOPE }]}
        activeScopeId={ALL_SCOPE}
        errorPath="projects/ux-ai-studio/ia.json"
        errorKind="broken"
      />,
    );
    expect(query.getByText("읽을 수 없습니다")).toBeInTheDocument();
    expect(query.queryByText("읽지 못했습니다")).not.toBeInTheDocument();
  });

  it("잘못이 없으면 까닭 줄을 두지 않는다", () => {
    render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" />);
    expect(query.queryByText("읽지 못했습니다")).not.toBeInTheDocument();
    expect(query.queryByText("읽을 수 없습니다")).not.toBeInTheDocument();
  });
});

describe("BRQ-0020 범위 고르개 — 경계 (DEV 9절)", () => {
  it("거르는 검색 칸을 두지 않는다. 범위를 고르는 것은 거르기가 아니다", () => {
    const { container } = render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" />);
    expect(container.querySelector("input")).toBeNull();
    expect(container.querySelector("textarea")).toBeNull();
  });

  it("바깥으로 나가는 링크도 폼도 두지 않는다", () => {
    const { container } = render(<ScopePicker scopes={SCOPES} activeScopeId="WU-001" />);
    expect(container.querySelector("a")).toBeNull();
    expect(container.querySelector("form")).toBeNull();
  });
});

describe("Base/ScopeChip — 변형 둘", () => {
  it("State=Default는 aria-checked가 거짓이다", () => {
    render(<ScopeChip label="WU-001" />);
    expect(query.getByRole("radio")).toHaveAttribute("aria-checked", "false");
  });

  it("State=Active는 aria-checked가 참이다", () => {
    render(<ScopeChip label="WU-001" active />);
    expect(query.getByRole("radio")).toHaveAttribute("aria-checked", "true");
  });

  it("showCount면 받은 수를 그대로 보인다", () => {
    render(<ScopeChip label="WU-001" count={16} showCount />);
    expect(query.getByText("16")).toBeInTheDocument();
  });
});
