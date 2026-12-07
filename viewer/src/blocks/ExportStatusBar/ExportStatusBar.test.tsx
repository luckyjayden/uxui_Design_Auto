import { describe, expect, it, vi } from "vitest";
import { render, screen as query, fireEvent } from "@testing-library/react";
import { ExportStatusBar } from "./ExportStatusBar";
import { screen as loadScreen } from "../../data/load";

/* BRQ-0010 내보내기 상태 줄 0.2.0.
 * 기본 네 상태 시험은 blocks.test.tsx에 있다. 여기서는 영역 둘(SCR-004-A07,
 * SCR-005-A08)의 props를 그대로 넣었을 때 내보내기의 흐름이 서는지 본다. */

const P = "ux-ai-studio";
const a07 = loadScreen(P, "SCR-004")!.areas.find((a) => a.id === "SCR-004-A07")!;
const a08 = loadScreen(P, "SCR-005")!.areas.find((a) => a.id === "SCR-005-A08")!;

/** resolveProps가 하는 일을 흉내 낸다. status는 state의 값으로, 나머지는 글자 그대로. */
function propsOf(area: typeof a07, exportState: string) {
  const { status: _s, onRetry: _o, ...rest } = area.props as Record<string, string>;
  return { ...rest, status: exportState };
}

describe("BRQ-0010 — 영역 둘의 props (POL-026)", () => {
  it("두 영역의 props 키가 같고 다섯이다", () => {
    const keys = (a: typeof a07) => Object.keys(a.props).sort();
    expect(keys(a07)).toEqual(["message", "onRetry", "retryLabel", "status", "tone"]);
    expect(keys(a08)).toEqual(keys(a07));
    expect(a07.props.status).toBe("exportState");
    expect(a07.props.onRetry).toBe("exportState");
  });
});

describe("BRQ-0010 — 내보내기의 흐름", () => {
  for (const area of [a07, a08]) {
    describe(area.id, () => {
      it("대기 → 내보내는 중 → 내려받음", () => {
        const { rerender } = render(<ExportStatusBar {...propsOf(area, "대기")} />);
        expect(query.getByText("아직 내보내지 않았습니다")).toBeInTheDocument();
        rerender(<ExportStatusBar {...propsOf(area, "내보내는 중")} />);
        expect(query.getByRole("status")).toHaveAttribute("aria-busy", "true");
        expect(query.getByText("내보내는 중")).toBeInTheDocument();
        rerender(<ExportStatusBar {...propsOf(area, "내려받음")} />);
        expect(query.getByText("내보냈습니다")).toBeInTheDocument();
        // message('내보내지 못했습니다')가 늘 적혀 있어도 끝났을 때는 보이지 않는다
        expect(query.queryByText("내보내지 못했습니다")).not.toBeInTheDocument();
        expect(query.queryByRole("button")).not.toBeInTheDocument();
      });

      it("예외: 실패하면 '내보내지 못했습니다'와 '다시 시도'를 보인다. 글을 되풀이하지 않는다", () => {
        render(<ExportStatusBar {...propsOf(area, "내보내지 못함")} />);
        expect(query.getAllByText("내보내지 못했습니다")).toHaveLength(1);
        expect(query.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
      });

      it("다시 시도를 누르면 onRetry('내보내는 중')이 불린다 — exportState를 바꾸는 자리", () => {
        const onRetry = vi.fn();
        render(<ExportStatusBar {...propsOf(area, "실패")} onRetry={onRetry} />);
        fireEvent.click(query.getByRole("button", { name: "다시 시도" }));
        expect(onRetry).toHaveBeenCalledWith("내보내는 중");
      });

      it("내보낼 것 없음은 대기와 다른 글로 보인다", () => {
        render(<ExportStatusBar {...propsOf(area, "내보낼 것 없음")} />);
        expect(query.getByText("내보낼 것이 없습니다")).toBeInTheDocument();
        expect(query.queryByRole("button")).not.toBeInTheDocument();
      });
    });
  }

  it("실패의 까닭이 제목과 다르면 아래에 적는다", () => {
    render(<ExportStatusBar status="failed" message="파일을 만들지 못했습니다" />);
    expect(query.getByText("내보내지 못했습니다")).toBeInTheDocument();
    expect(query.getByText("파일을 만들지 못했습니다")).toBeInTheDocument();
  });
});
