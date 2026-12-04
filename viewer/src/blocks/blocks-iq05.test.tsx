import { describe, expect, it, vi } from "vitest";
import type { ComponentType } from "react";
import { render, screen as query, fireEvent } from "@testing-library/react";
import { screen as loadScreen, screenIds } from "../data/load";
import { LOST_SELECTION, LINK_UNAVAILABLE, NO_POLICY } from "../base/notices";
import { READ_ERROR_LABEL } from "../base/ReadError/ReadError";
import { METRIC_MISSING } from "../base/MetricItem/MetricItem";
import { VERDICT_LABEL } from "../base/ItemRow/ItemRow";
import { EmptyState } from "./EmptyState/EmptyState";
import { ChangeNotice } from "./ChangeNotice/ChangeNotice";
import { AreaDetailPanel } from "./AreaDetailPanel/AreaDetailPanel";
import { ItemList } from "./ItemList/ItemList";
import { ProjectCardList } from "./ProjectCardList/ProjectCardList";
import { MetricSummary } from "./MetricSummary/MetricSummary";
import { SummaryCard } from "./SummaryCard/SummaryCard";
import { RefList, REF_GROUP_LABEL, VERSION_RANGE_NONE } from "./RefList/RefList";
import { TabContent } from "./TabContent/TabContent";
import { WorkUnitList } from "./WorkUnitList/WorkUnitList";
import { FlowDiagram } from "./FlowDiagram/FlowDiagram";
import { ScreenMap } from "./ScreenMap/ScreenMap";
import { StageProgress, NO_WORK_UNITS } from "./StageProgress/StageProgress";
import { WaitingNotice } from "./WaitingNotice/WaitingNotice";

/* 구현 검증 IQ-05(보고서 8절 (1)~(3))의 블록 쪽 자리.
 * 2026-12-04 사람이 정했다 — 읽기 실패를 화면에 글로 보인다.
 * 상황을 알아내 값을 세우는 일은 08 render이고, 여기서는 값이 오면 블록이
 * 화면 파일에 적힌 글자 그대로 그리는지만 본다. */

const P = "ux-ai-studio";
const allAreas = screenIds(P).flatMap((id) => loadScreen(P, id)?.areas ?? []);
const allExceptions = allAreas.flatMap((a) => a.exceptions ?? []).join("\n");

describe("글자가 화면 파일의 exceptions와 같다", () => {
  const phrases = [
    ...Object.values(LOST_SELECTION),
    ...Object.values(LINK_UNAVAILABLE),
    NO_POLICY,
    ...Object.values(READ_ERROR_LABEL),
    METRIC_MISSING,
    VERDICT_LABEL.none,
    VERDICT_LABEL.unknown,
    ...Object.values(REF_GROUP_LABEL),
    VERSION_RANGE_NONE,
    NO_WORK_UNITS,
  ];
  for (const p of phrases) {
    it(`'${p}'`, () => {
      expect(allExceptions).toContain(`'${p}'`);
    });
  }
});

describe("읽기 실패 — errorKind·errorPath를 받는 블록 열둘", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const BLOCKS: [string, ComponentType<any>][] = [
    ["BLK-0012 EmptyState", EmptyState],
    ["BLK-0020 TabContent", TabContent],
    ["BRQ-0001 ProjectCardList", ProjectCardList],
    ["BRQ-0002 MetricSummary", MetricSummary],
    ["BRQ-0004 SummaryCard", SummaryCard],
    ["BRQ-0006 ChangeNotice", ChangeNotice],
    ["BRQ-0007·0014 ItemList", ItemList],
    ["BRQ-0008·0013·0015 RefList", RefList],
    ["BRQ-0009 FlowDiagram", FlowDiagram],
    ["BRQ-0012 AreaDetailPanel", AreaDetailPanel],
    ["BRQ-0017 ScreenMap", ScreenMap],
    ["BRQ-0018 WorkUnitList", WorkUnitList],
  ];

  for (const [name, Block] of BLOCKS) {
    it(`${name}: 없는 파일이면 '읽지 못했습니다'와 경로만 그 자리에 둔다`, () => {
      const { container } = render(
        <Block errorKind="missing" errorPath="projects/p/ia.json" />,
      );
      expect(query.getByText("읽지 못했습니다")).toBeInTheDocument();
      expect(query.getByText("projects/p/ia.json")).toBeInTheDocument();
      expect(container.querySelectorAll("[data-read-error]")).toHaveLength(1);
    });

    it(`${name}: 깨진 JSON이면 '읽을 수 없습니다'`, () => {
      render(<Block errorKind="broken" errorPath="projects/p/requirements.json" />);
      expect(query.getByText("읽을 수 없습니다")).toBeInTheDocument();
      expect(query.queryByText("읽지 못했습니다")).not.toBeInTheDocument();
    });
  }

  it("값이 없으면 평소대로 그린다", () => {
    const { container } = render(<RefList groups={[]} emptyMessage="연결된 항목이 없습니다" />);
    expect(container.querySelector("[data-read-error]")).toBeNull();
    expect(query.getByText("연결된 항목이 없습니다")).toBeInTheDocument();
  });
});

describe("고른 것이 사라짐 — A01의 예외가 서는 A04의 블록", () => {
  it("예외는 A01(글로벌 헤더)에 적혀 있고 글은 A04에 선다고 적혀 있다", () => {
    for (const [sid, phrase] of Object.entries(LOST_SELECTION)) {
      const a01 = loadScreen(P, sid)!.areas.find((a) => a.id === `${sid}-A01`)!;
      expect(a01.block.id).toBe("BLK-0001");
      const ex = a01.exceptions.find((e) => e.includes(`'${phrase}'`))!;
      expect(ex).toContain("A04");
    }
  });

  it("RefList — SCR-003·004·007의 A04, SCR-006의 A05", () => {
    render(
      <RefList groups={[[{ id: "REQ-001", title: "남은 줄" }]]} lostMessage={LOST_SELECTION["SCR-003"]} />,
    );
    expect(query.getByText("고른 항목이 없습니다")).toBeInTheDocument();
    expect(query.queryByText("남은 줄")).not.toBeInTheDocument();
  });

  it("AreaDetailPanel — SCR-005-A04", () => {
    render(
      <AreaDetailPanel sections={[["줄"]]} sectionLabels={["디스크립션"]} lostMessage={LOST_SELECTION["SCR-005"]} />,
    );
    expect(query.getByText("고른 영역이 없습니다")).toBeInTheDocument();
    expect(query.queryByText("줄")).not.toBeInTheDocument();
  });

  it("SummaryCard — SCR-006-A04", () => {
    render(<SummaryCard summary={{ title: "QA-01" }} lostMessage={LOST_SELECTION["SCR-006"]} />);
    expect(query.getByText("고른 규칙이 없습니다")).toBeInTheDocument();
    expect(query.queryByText("QA-01")).not.toBeInTheDocument();
  });
});

describe("BRQ-0002 — '수치 없음'과 칸 하나의 읽기 실패", () => {
  it("SCR-006-A02: metric이 없으면 반영률 자리에 '수치 없음', 다른 수치는 그대로", () => {
    render(
      <MetricSummary
        metrics={[
          { label: "반영률", value: null, missing: true },
          { label: "통과", value: 5 },
          { label: "실패", value: 2 },
        ]}
      />,
    );
    expect(query.getByText("수치 없음")).toBeInTheDocument();
    expect(query.getByText("5")).toBeInTheDocument();
    expect(query.getByText("2")).toBeInTheDocument();
  });

  it("SCR-008-A02: 읽지 못해서 없는 것과 실제로 0인 것을 문구로 가른다", () => {
    render(
      <MetricSummary
        metrics={[
          { label: "화면", value: 0 },
          { label: "작업 단위", value: null, errorKind: "missing", errorPath: "projects/p/ia.json" },
        ]}
      />,
    );
    expect(query.getByText("0")).toBeInTheDocument();
    expect(query.getByText("읽지 못했습니다")).toBeInTheDocument();
    expect(query.getByText("projects/p/ia.json")).toBeInTheDocument();
  });

  it("까닭 없이 값이 없는 칸은 여전히 건너뛴다", () => {
    render(<MetricSummary metrics={[{ label: "가", value: null }, { label: "나", value: 1 }]} />);
    expect(query.queryByText("가")).not.toBeInTheDocument();
  });
});

describe("BRQ-0014 — '판정 없음'·'알 수 없음' (SCR-006-A03)", () => {
  it("줄이 없는 규칙은 '판정 없음'이고 누를 수 없다", () => {
    const onSelect = vi.fn();
    render(
      <ItemList
        showVerdict
        onSelect={onSelect}
        items={[
          { id: "QA-01", title: "반영률", verdict: "통과" },
          { id: "QA-02", title: "정책", verdict: null },
        ]}
      />,
    );
    expect(query.getByText("판정 없음")).toBeInTheDocument();
    expect(query.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(query.getByText("정책"));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("'통과'도 '실패'도 아닌 값은 '알 수 없음'", () => {
    render(<ItemList showVerdict items={[{ id: "QA-03", verdict: "보류" }]} />);
    expect(query.getByText("알 수 없음")).toBeInTheDocument();
    expect(query.queryByText("보류")).not.toBeInTheDocument();
  });

  it("판정을 보이지 않는 목록(BRQ-0007)은 그대로다", () => {
    const onSelect = vi.fn();
    render(<ItemList onSelect={onSelect} items={[{ id: "REQ-001", title: "가" }]} />);
    fireEvent.click(query.getByRole("button"));
    expect(onSelect).toHaveBeenCalledWith("REQ-001");
    expect(query.queryByText("판정 없음")).not.toBeInTheDocument();
  });
});

describe("RefList — 따로 세우는 묶음과 묶음별 빈 글", () => {
  it("SCR-007-A04: '알 수 없는 판정'은 묶음 둘 밖에 따로 선다", () => {
    render(
      <RefList
        groups={[
          { label: "수정 필요", items: [{ id: "REQ-001" }] },
          { label: "검토 필요", items: [] },
        ]}
        asideGroups={[{ label: REF_GROUP_LABEL.unknownVerdict, items: [{ id: "POL-009" }] }]}
      />,
    );
    expect(query.getByText("알 수 없는 판정")).toBeInTheDocument();
    expect(document.querySelector('[data-ref-id="POL-009"]')).not.toBeNull();
  });

  it("SCR-006-A06: '폐기된 블록'은 '알 수 없는 블록'과 따로 선다", () => {
    render(
      <RefList
        showBlockStatus
        groups={[{ label: REF_GROUP_LABEL.unknownBlock, items: [{ id: "BLK-9999" }] }]}
        asideGroups={[{ label: REF_GROUP_LABEL.deprecatedBlock, items: [{ id: "BLK-0004" }] }]}
      />,
    );
    expect(query.getByText("알 수 없는 블록")).toBeInTheDocument();
    expect(query.getByText("폐기된 블록")).toBeInTheDocument();
  });

  it("SCR-005-A06: 버전 범위가 없으면 '버전 범위 없음'을 보이고 줄은 그대로", () => {
    render(
      <RefList showVersionRange groups={[[{ id: "BLK-0001", meta: "^2" }, { id: "BRQ-0099", title: "새 블록" }]]} />,
    );
    expect(query.getByText("^2")).toBeInTheDocument();
    expect(query.getByText("버전 범위 없음")).toBeInTheDocument();
    expect(query.getByText("새 블록")).toBeInTheDocument();
  });

  it("SCR-005-A05: 정책 묶음만 비면 그 묶음 아래 '걸린 정책이 없습니다'", () => {
    render(
      <RefList
        groups={[
          { label: "요구사항", items: [{ id: "REQ-001" }] },
          { label: "정책", items: [], emptyMessage: NO_POLICY },
        ]}
        emptyMessage="연결된 항목이 없습니다"
      />,
    );
    expect(query.getByText("정책")).toBeInTheDocument();
    expect(query.getByText("걸린 정책이 없습니다")).toBeInTheDocument();
    expect(query.queryByText("연결된 항목이 없습니다")).not.toBeInTheDocument();
  });

  it("묶음이 모두 비면 묶음별 글이 아니라 목록 전체의 emptyMessage", () => {
    render(
      <RefList groups={[{ label: "정책", items: [], emptyMessage: NO_POLICY }]} emptyMessage="연결된 항목이 없습니다" />,
    );
    expect(query.getByText("연결된 항목이 없습니다")).toBeInTheDocument();
  });
});

describe("BRQ-0003 — '작업 단위 없음' (SCR-002-A04)", () => {
  it("화면설계서 단계에 작업 단위가 없으면 배지 자리에 그 글", () => {
    render(
      <StageProgress
        steps={[
          { id: "IA", name: "정보 구조도", state: "승인" },
          { id: "SB", name: "화면설계서", state: "대기", noWorkUnits: true },
        ]}
      />,
    );
    expect(query.getByText("작업 단위 없음")).toBeInTheDocument();
    expect(query.queryByText("대기")).not.toBeInTheDocument();
    expect(query.getByText("승인")).toBeInTheDocument();
  });
});

describe("링크를 세우지 못한 까닭", () => {
  it("BRQ-0004 SCR-006-A04: owner_agent가 비면 세션 링크를 비활성으로 두고 '넘길 담당이 적혀 있지 않습니다'", () => {
    render(
      <SummaryCard
        summary={{ title: "QA-01" }}
        links={[
          { label: "GitHub", href: "https://github.com" },
          { label: "세션", disabledMessage: LINK_UNAVAILABLE.noOwner },
        ]}
      />,
    );
    expect(query.getByText("넘길 담당이 적혀 있지 않습니다")).toBeInTheDocument();
    expect(query.getAllByRole("link")).toHaveLength(1);
  });

  it("BRQ-0004 SCR-002-A05: 'PR이 아직 열리지 않았습니다'·'아직 만들어지지 않았습니다'", () => {
    render(
      <SummaryCard
        summary={{ title: "정보 구조도" }}
        links={[
          { label: "PR", disabledMessage: LINK_UNAVAILABLE.prNotOpen },
          { label: "구조로 보기", internal: true, disabledMessage: LINK_UNAVAILABLE.notCreated },
        ]}
      />,
    );
    expect(query.getByText("PR이 아직 열리지 않았습니다")).toBeInTheDocument();
    expect(query.getByText("아직 만들어지지 않았습니다")).toBeInTheDocument();
    expect(query.queryByRole("button")).not.toBeInTheDocument();
  });

  it("BRQ-0004: 까닭이 없으면 '연결할 곳이 없습니다' (0.1.0 그대로)", () => {
    render(<SummaryCard summary={{ title: "t" }} links={[{ label: "GitHub" }]} />);
    expect(query.getByText("연결할 곳이 없습니다")).toBeInTheDocument();
  });

  it("BRQ-0005 SCR-002-A02: 'PR이 아직 열리지 않았습니다'", () => {
    render(
      <WaitingNotice title="정보 구조도의 승인을 기다립니다" actionLabel="PR 열기"
        actionDisabledMessage={LINK_UNAVAILABLE.prNotOpen} />,
    );
    expect(query.getByText("PR이 아직 열리지 않았습니다")).toBeInTheDocument();
    expect(query.queryByRole("link")).not.toBeInTheDocument();
  });

  it("BRQ-0005: 펼친 줄에도 까닭을 적는다", () => {
    render(
      <WaitingNotice title="t" expandable expanded
        others={[{ title: "요구사항", actionLabel: "열기", actionDisabledMessage: LINK_UNAVAILABLE.notCreated }]} />,
    );
    expect(query.getByText("아직 만들어지지 않았습니다")).toBeInTheDocument();
  });
});
