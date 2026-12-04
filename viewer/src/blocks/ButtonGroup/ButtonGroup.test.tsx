import { describe, expect, it, vi } from "vitest";
import { render, screen as query, fireEvent } from "@testing-library/react";
import { ButtonGroup } from "./ButtonGroup";
import { screen as loadScreen, screenIds } from "../../data/load";

/* BLK-0003 버튼 그룹 2.1.1 — 동작 단추.
 * 링크 쪽 시험은 blocks.test.tsx에 있다. 여기서는 내보내기(SCR-004-A05 PNG,
 * SCR-005-A07 PPTX)를 일으키는 동작 단추와 영역 여섯의 props 덮기를 본다. */

const P = "ux-ai-studio";
const areas = screenIds(P)
  .flatMap((id) => loadScreen(P, id)?.areas ?? [])
  .filter((a) => a.block.id === "BLK-0003");
const area = (id: string) => areas.find((a) => a.id === id)!;

describe("BLK-0003 — 쓰는 영역과 props (POL-026)", () => {
  it("쓰는 영역 여섯이다. SCR-008-A08도 든다", () => {
    expect(areas.map((a) => a.id).sort()).toEqual([
      "SCR-001-A04", "SCR-003-A06", "SCR-004-A05", "SCR-005-A07", "SCR-007-A07", "SCR-008-A08",
    ]);
  });

  it("여섯 영역의 props 키는 레지스트리의 셋뿐이다", () => {
    const keys = new Set<string>();
    areas.forEach((a) => Object.keys(a.props).forEach((k) => keys.add(k)));
    expect([...keys].sort()).toEqual(["disabled", "primaryAction", "secondaryAction"]);
  });
});

describe("BLK-0003 — 동작 단추 (내보내기)", () => {
  it("onPrimaryAction이 있으면 주 단추는 링크가 아니라 단추다. 누르면 부른다", () => {
    const a05 = area("SCR-004-A05");
    const onPrimaryAction = vi.fn();
    render(
      <ButtonGroup {...a05.props} secondaryHref="https://github.com" onPrimaryAction={onPrimaryAction} />,
    );
    const btn = query.getByRole("button", { name: "유저 플로우 PNG 내보내기" });
    fireEvent.click(btn);
    expect(onPrimaryAction).toHaveBeenCalledTimes(1);
    // 보조(저장소 열기)는 그대로 바깥 링크다
    expect(query.getByRole("link", { name: /저장소 열기/ })).toHaveAttribute("target", "_blank");
    expect(query.queryByText("연결할 곳이 없습니다")).not.toBeInTheDocument();
  });

  it("PPTX 내보내기도 같다 — SCR-005-A07", () => {
    const a07 = area("SCR-005-A07");
    const onPrimaryAction = vi.fn();
    render(<ButtonGroup {...a07.props} onPrimaryAction={onPrimaryAction} secondaryHref="https://claude.ai/code" />);
    fireEvent.click(query.getByRole("button", { name: "화면설계서 PPTX 내보내기" }));
    expect(onPrimaryAction).toHaveBeenCalledTimes(1);
  });

  it("onSecondaryAction이 있으면 보조 단추도 동작 단추다", () => {
    const onSecondaryAction = vi.fn();
    render(
      <ButtonGroup primaryAction="가" secondaryAction="나"
        onPrimaryAction={() => {}} onSecondaryAction={onSecondaryAction} />,
    );
    fireEvent.click(query.getByRole("button", { name: "나" }));
    expect(onSecondaryAction).toHaveBeenCalledTimes(1);
    expect(query.queryByRole("link")).not.toBeInTheDocument();
  });

  it("콜백과 주소가 함께 오면 콜백을 따른다", () => {
    render(<ButtonGroup primaryAction="가" primaryHref="https://claude.ai" onPrimaryAction={() => {}} />);
    expect(query.getByRole("button", { name: "가" })).toBeInTheDocument();
    expect(query.queryByRole("link")).not.toBeInTheDocument();
  });

  it("예외: 다이어그램이 비어 있으면 내보내기를 누를 수 없게 둔다 (disabled)", () => {
    const onPrimaryAction = vi.fn();
    render(
      <ButtonGroup primaryAction="유저 플로우 PNG 내보내기" secondaryAction="저장소 열기"
        disabled onPrimaryAction={onPrimaryAction} secondaryHref="https://github.com" />,
    );
    expect(query.queryByRole("button")).not.toBeInTheDocument();
    const off = query.getByText("유저 플로우 PNG 내보내기");
    expect(off).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(off);
    expect(onPrimaryAction).not.toHaveBeenCalled();
  });

  it("loading이면 누를 수 없고 aria-busy가 선다. 까닭은 적지 않는다", () => {
    const onPrimaryAction = vi.fn();
    render(<ButtonGroup primaryAction="유저 플로우 PNG 내보내기" onPrimaryAction={onPrimaryAction} loading />);
    const btn = query.getByRole("button", { name: "유저 플로우 PNG 내보내기" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    fireEvent.click(btn);
    expect(onPrimaryAction).not.toHaveBeenCalled();
    expect(query.queryByText("연결할 곳이 없습니다")).not.toBeInTheDocument();
  });

  it("예외: 보조 링크의 주소를 만들지 못하면 그 단추만 비활성이고 '연결할 곳이 없습니다'를 적는다", () => {
    const onPrimaryAction = vi.fn();
    render(
      <ButtonGroup primaryAction="유저 플로우 PNG 내보내기" secondaryAction="저장소 열기"
        onPrimaryAction={onPrimaryAction} />,
    );
    // 주 단추는 살아 있다
    fireEvent.click(query.getByRole("button", { name: "유저 플로우 PNG 내보내기" }));
    expect(onPrimaryAction).toHaveBeenCalledTimes(1);
    expect(query.getByText("저장소 열기").closest("span")).toHaveAttribute("aria-disabled", "true");
    expect(query.getByText("연결할 곳이 없습니다")).toBeInTheDocument();
  });

  it("예외: 아직 파일이 없는 문서는 '아직 만들어지지 않았습니다'를 보일 수 있다", () => {
    render(
      <ButtonGroup primaryAction="화면설계서 PPTX 내보내기" secondaryAction="세션에서 알리기"
        onPrimaryAction={() => {}} disabledMessage="아직 만들어지지 않았습니다" />,
    );
    expect(query.getByText("아직 만들어지지 않았습니다")).toBeInTheDocument();
  });

  it("예외: PR 번호가 없으면 'PR이 아직 열리지 않았습니다'를 보일 수 있다 — SCR-008-A08", () => {
    render(<ButtonGroup {...area("SCR-008-A08").props} disabledMessage="PR이 아직 열리지 않았습니다" />);
    expect(query.getByText("PR이 아직 열리지 않았습니다")).toBeInTheDocument();
    expect(query.queryByRole("link")).not.toBeInTheDocument();
  });

  it("주 단추만 링크가 있고 보조 주소가 없으면 보조는 주 주소로 나간다 (2.1.1 그대로)", () => {
    render(<ButtonGroup primaryAction="가" secondaryAction="나" primaryHref="https://claude.ai" />);
    expect(query.getAllByRole("link")).toHaveLength(2);
  });
});
