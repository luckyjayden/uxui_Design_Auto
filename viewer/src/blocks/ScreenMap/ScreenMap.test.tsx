import { describe, expect, it, vi } from "vitest";
import { render, screen as query, fireEvent } from "@testing-library/react";
import { ScreenMap, type ScreenMapEdge, type ScreenMapProps } from "./ScreenMap";
import { ScreenNode } from "../../base/ScreenNode/ScreenNode";
import { BoundaryTag } from "../../base/BoundaryTag/BoundaryTag";
import { screen as loadScreen } from "../../data/load";
import { buildState } from "../../data/screenState";

/* BRQ-0017이 SCR-008-A03의 디스크립션·인터랙션·예외대로 도는지 본다.
 * 화면설계서가 구현 명세다.
 *
 * 이 파일이 가장 먼저 못 박는 것 둘이다.
 *   - **받은 이동 27건을 하나도 빼지 않고 긋는가**
 *   - **같은 두 화면 사이라도 `trigger`가 다르면 따로 긋는가** */

const a03 = loadScreen("ux-ai-studio", "SCR-008")!.areas.find(
  (a) => a.id === "SCR-008-A03",
)!;

interface Built {
  screenNodes: {
    id: string;
    title?: string;
    menu?: string | null;
    group?: string | null;
    unitId?: string | null;
    broken?: boolean;
  }[];
  screenEdges: ScreenMapEdge[];
}

/** 08의 `scr008` 빌더가 세운 값. 블록은 이것을 그대로 받는다. */
const built = buildState("ux-ai-studio", "SCR-008") as unknown as Built;

const lines = () => [...document.querySelectorAll("[data-edge]")];
const labels = () => [...document.querySelectorAll("[data-edge-label]")];
const cards = () => [...document.querySelectorAll("[data-screen-node]")];

describe("BRQ-0017 화면 지도 — 설계가 적은 props를 그대로 받는다 (POL-026)", () => {
  it("SCR-008-A03의 props 키 여덟이 컴포넌트의 prop 이름과 글자 그대로 같다", () => {
    // keyof로 묶어 두어 컴포넌트가 이 이름을 받지 않으면 tsc -b가 먼저 깨진다.
    // highlightGroupTitle·emptyDescription은 PR #33(f98cc4a)이 설계에 넣은 둘이다.
    // showBoundaryTags는 설계에 없는 제안으로 남아 있어 여기에 들지 않는다.
    const names: (keyof ScreenMapProps)[] = [
      "nodes",
      "edges",
      "selectedNodeId",
      "onSelectNode",
      "highlightGroupId",
      "emptyMessage",
      "highlightGroupTitle",
      "emptyDescription",
    ];
    expect(Object.keys(a03.props).sort()).toEqual([...names].sort());
  });

  it("이 블록을 쓰는 영역은 SCR-008-A03 하나다", () => {
    const used: string[] = [];
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const s = loadScreen("ux-ai-studio", `SCR-00${n}`);
      for (const a of s?.areas ?? []) {
        if (a.block.id === "BRQ-0017") used.push(a.id);
      }
    }
    expect(used).toEqual(["SCR-008-A03"]);
  });

  it("영역이 적어 둔 버전 범위가 ^0이다 (POL-023)", () => {
    expect(a03.block.version).toBe("^0");
  });
});

describe("BRQ-0017 화면 지도 — 이동을 하나도 빼지 않는다 (REQ-020, POL-010)", () => {
  it("`ia.json`의 이동이 27건이고 08이 세운 edges도 27건이다", () => {
    expect(built.screenEdges).toHaveLength(27);
  });

  it("27건을 **모두** 긋는다. 아홉만 그리지 않는다", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    expect(lines()).toHaveLength(27);
    expect(labels()).toHaveLength(27);
  });

  it("그은 선의 차례와 짝이 받은 edges와 한 줄도 어긋나지 않는다", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    expect(lines().map((el) => el.getAttribute("data-edge"))).toEqual(
      built.screenEdges.map((e) => `${e.from}→${e.to}`),
    );
  });

  it("선마다 그 이동의 `trigger`가 글자 그대로 붙는다", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    expect(labels().map((el) => el.textContent)).toEqual(
      built.screenEdges.map((e) => e.trigger),
    );
  });

  it("화면 카드도 `items` 그대로 여덟이고 차례를 다시 정하지 않는다 (POL-009)", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    expect(cards().map((el) => el.getAttribute("data-screen-node"))).toEqual(
      built.screenNodes.map((n) => n.id),
    );
  });
});

describe("BRQ-0017 화면 지도 — 같은 짝도 trigger가 다르면 따로 긋는다 (A03 디스크립션 3번)", () => {
  /** `ia.json`에 실제로 있는 짝이다. SCR-006에서 SCR-002로 가는 길이 둘이다. */
  const DOUBLE = built.screenEdges.filter(
    (e) => e.from === "SCR-006" && e.to === "SCR-002",
  );

  it("저장소에 이미 같은 짝의 이동이 둘 있고 trigger가 서로 다르다", () => {
    expect(DOUBLE).toHaveLength(2);
    expect(new Set(DOUBLE.map((e) => e.trigger)).size).toBe(2);
  });

  it("그 짝의 화살표가 하나로 묶이지 않고 둘이 선다", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    expect(
      document.querySelectorAll('[data-edge="SCR-006→SCR-002"]'),
    ).toHaveLength(2);
  });

  it("두 화살표에 서로 다른 trigger가 각각 붙는다", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    const texts = [
      ...document.querySelectorAll('[data-edge-label="SCR-006→SCR-002"]'),
    ].map((el) => el.textContent);
    expect(texts).toEqual(DOUBLE.map((e) => e.trigger));
    expect(new Set(texts).size).toBe(2);
  });

  it("두 선이 겹치지 않게 세로로 벌어진다. 겹치면 둘인 것이 보이지 않는다", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    const ds = [
      ...document.querySelectorAll('[data-edge="SCR-006→SCR-002"] path'),
    ].map((el) => el.getAttribute("d"));
    expect(new Set(ds).size).toBe(ds.length);
  });

  it("오가는 선도 따로 긋는다. SCR-002 ↔ SCR-003이 두 줄이다", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    expect(
      document.querySelectorAll('[data-edge="SCR-002→SCR-003"]'),
    ).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-edge="SCR-003→SCR-002"]'),
    ).toHaveLength(1);
  });

  it("짝이 같아도 trigger가 같은 줄을 지어내지 않는다 — 넷을 주면 넷을 긋는다", () => {
    const edges: ScreenMapEdge[] = [
      { from: "A", to: "B", trigger: "하나" },
      { from: "A", to: "B", trigger: "둘" },
      { from: "A", to: "B", trigger: "셋" },
      { from: "B", to: "A", trigger: "넷" },
    ];
    render(
      <ScreenMap nodes={[{ id: "A", title: "가" }, { id: "B", title: "나" }]} edges={edges} />,
    );
    expect(lines()).toHaveLength(4);
    expect(labels().map((el) => el.textContent)).toEqual(["하나", "둘", "셋", "넷"]);
  });
});

describe("BRQ-0017 화면 지도 — 배치 (시안 20:1095)", () => {
  it("너비 우선으로 깊이를 재어 SCR-003~SCR-008이 한 열에 선다", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    const left = (id: string) =>
      (document.querySelector(`[data-screen-node="${id}"]`)!.parentElement as HTMLElement)
        .style.left;
    const col2 = ["SCR-003", "SCR-004", "SCR-005", "SCR-006", "SCR-007", "SCR-008"].map(left);
    expect(new Set(col2).size).toBe(1);
    // 세 열이다. 최장경로로 재면 SCR-008이 한 열 더 밀린다.
    expect(new Set([left("SCR-001"), left("SCR-002"), left("SCR-003")]).size).toBe(3);
  });

  it("열은 세로로 가운데를 맞춘다. 시안에서 SCR-001이 280이었다", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    const box = (id: string) =>
      document.querySelector(`[data-screen-node="${id}"]`)!.parentElement as HTMLElement;
    expect(box("SCR-001").style.top).toBe("280px");
    expect(box("SCR-003").style.top).toBe("40px");
    expect(box("SCR-003").style.width).toBe("220px");
    expect(box("SCR-003").style.height).toBe("88px");
  });

  it("뿌리가 없는 그래프에서도 멈추지 않고 모든 카드를 세운다", () => {
    // `ia.json`이 그렇다. SCR-001에도 들어오는 선이 있어 들어오는 선이 없는
    // 화면이 하나도 없다. 그래도 여덟 장이 다 선다.
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    expect(cards()).toHaveLength(8);
  });

  it("어느 선에도 닿지 않는 화면도 빼지 않는다", () => {
    render(
      <ScreenMap
        nodes={[{ id: "A" }, { id: "B" }, { id: "홀로" }]}
        edges={[{ from: "A", to: "B", trigger: "간다" }]}
      />,
    );
    expect(cards().map((el) => el.getAttribute("data-screen-node"))).toEqual([
      "A",
      "B",
      "홀로",
    ]);
  });
});

describe("BRQ-0017 화면 지도 — 카드를 고른다 (인터랙션 1번, UF-043)", () => {
  it("카드를 누르면 그 화면 ID로 onSelectNode를 부른다", () => {
    const onSelectNode = vi.fn();
    render(
      <ScreenMap
        nodes={built.screenNodes}
        edges={built.screenEdges}
        onSelectNode={onSelectNode}
      />,
    );
    fireEvent.click(document.querySelector('[data-screen-node="SCR-005"]')!);
    expect(onSelectNode).toHaveBeenCalledWith("SCR-005");
  });

  it("고른 카드를 색만이 아니라 aria-pressed로도 알린다", () => {
    render(
      <ScreenMap
        nodes={built.screenNodes}
        edges={built.screenEdges}
        selectedNodeId="SCR-003"
      />,
    );
    const picked = document.querySelector('[data-screen-node="SCR-003"]')!;
    expect(picked.getAttribute("aria-pressed")).toBe("true");
    expect(picked.getAttribute("data-node-state")).toBe("selected");
    expect(
      document.querySelector('[data-screen-node="SCR-005"]')!.getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("선은 누르는 자리가 아니다. 선에 버튼이 없다", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    for (const el of lines()) {
      expect(el.querySelector("button")).toBeNull();
    }
    // 누를 수 있는 것은 카드 여덟뿐이다.
    expect(query.getAllByRole("button")).toHaveLength(8);
  });
});

describe("BRQ-0017 화면 지도 — 묶음 강조 (인터랙션 4번, 디스크립션 5번)", () => {
  it("고른 묶음에 속한 카드만 강조하고 테두리를 두른다", () => {
    render(
      <ScreenMap
        nodes={built.screenNodes}
        edges={built.screenEdges}
        highlightGroupId="WU-002"
      />,
    );
    const marked = [...document.querySelectorAll('[data-node-state="highlighted"]')].map(
      (el) => el.getAttribute("data-screen-node"),
    );
    expect(marked).toEqual(["SCR-003", "SCR-004"]);
    expect(document.querySelector('[data-group-box="WU-002"]')).not.toBeNull();
  });

  it("강조해도 카드와 화살표를 하나도 빼지 않는다", () => {
    render(
      <ScreenMap
        nodes={built.screenNodes}
        edges={built.screenEdges}
        highlightGroupId="WU-002"
      />,
    );
    expect(cards()).toHaveLength(8);
    expect(lines()).toHaveLength(27);
  });

  it("고른 카드가 묶음 강조보다 앞선다 (시안의 SCR-003)", () => {
    render(
      <ScreenMap
        nodes={built.screenNodes}
        edges={built.screenEdges}
        highlightGroupId="WU-002"
        selectedNodeId="SCR-003"
      />,
    );
    expect(
      document.querySelector('[data-screen-node="SCR-003"]')!.getAttribute("data-node-state"),
    ).toBe("selected");
    expect(
      document.querySelector('[data-screen-node="SCR-004"]')!.getAttribute("data-node-state"),
    ).toBe("highlighted");
  });

  it("묶음 이름표는 받은 것만 보인다. 이름을 지어내지 않는다 (POL-004)", () => {
    const { rerender } = render(
      <ScreenMap
        nodes={built.screenNodes}
        edges={built.screenEdges}
        highlightGroupId="WU-002"
      />,
    );
    expect(query.getByText("WU-002")).toBeInTheDocument();
    rerender(
      <ScreenMap
        nodes={built.screenNodes}
        edges={built.screenEdges}
        highlightGroupId="WU-002"
        highlightGroupTitle="문서와 플로우 보기"
      />,
    );
    expect(query.getByText("WU-002 문서와 플로우 보기")).toBeInTheDocument();
  });

  it("고르지 않았으면 테두리를 두르지 않는다", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    expect(document.querySelector("[data-group-box]")).toBeNull();
  });
});

describe("BRQ-0017 화면 지도 — 예외", () => {
  it("화면이 하나도 없으면 '비어 있음'을 보인다 (예외 5·8번)", () => {
    render(<ScreenMap nodes={[]} edges={[]} emptyMessage="비어 있음" />);
    expect(query.getByText("비어 있음")).toBeInTheDocument();
    expect(query.getByText("정보 구조도에 그릴 화면이 없습니다.")).toBeInTheDocument();
  });

  it("빈 상태에서는 다른 화면으로 가지 않는다. 누를 자리가 없다", () => {
    render(<ScreenMap nodes={[]} edges={[]} />);
    expect(query.queryAllByRole("button")).toHaveLength(0);
    expect(query.queryAllByRole("link")).toHaveLength(0);
  });

  it("이동이 하나도 없으면 화살표 없이 카드만 늘어놓는다 (예외 6번)", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={[]} />);
    expect(cards()).toHaveLength(8);
    expect(lines()).toHaveLength(0);
  });

  it("대상이 `items`에 없는 이동은 긋지 않고 출발 카드에 끊긴 표시만 붙인다 (예외 7번, POL-011)", () => {
    render(
      <ScreenMap
        nodes={[
          { id: "SCR-001", title: "프로젝트 목록", broken: true },
          { id: "SCR-002", title: "프로젝트 진행 현황" },
        ]}
        edges={[
          { from: "SCR-001", to: "SCR-002", trigger: "카드를 누른다" },
          { from: "SCR-001", to: "SCR-099", trigger: "없는 데로 간다", broken: true },
        ]}
      />,
    );
    expect(lines()).toHaveLength(1);
    expect(lines()[0].getAttribute("data-edge")).toBe("SCR-001→SCR-002");
    expect(query.getByText("끊긴 이동")).toBeInTheDocument();
    expect(query.getByTitle("아직 만들어지지 않았거나 지워진 항목입니다")).toBeInTheDocument();
    // 카드는 둘 다 그대로 선다. 빼지 않는다.
    expect(cards()).toHaveLength(2);
  });
});

describe("BRQ-0017 화면 지도 — 경계 (POL-022, POL-034)", () => {
  it("요구사항·정책 ID를 따라가는 자리를 두지 않는다", () => {
    render(
      <ScreenMap
        nodes={built.screenNodes}
        edges={built.screenEdges}
        selectedNodeId="SCR-003"
      />,
    );
    // 누를 수 있는 것은 화면 카드뿐이고 그 값은 모두 화면 ID다.
    const ids = query.getAllByRole("button").map((b) => b.getAttribute("data-screen-node"));
    expect(ids.every((id) => /^SCR-\d{3}$/.test(id ?? ""))).toBe(true);
  });

  it("승인하거나 실행하는 버튼이 없다 (POL-002)", () => {
    render(<ScreenMap nodes={built.screenNodes} edges={built.screenEdges} />);
    expect(query.queryByText(/승인|실행|저장/)).toBeNull();
  });
});

describe("Base/ScreenNode 18:1041", () => {
  it("ID 배지·제목·메뉴·그룹을 보인다", () => {
    render(
      <ScreenNode
        node={{ id: "SCR-001", title: "프로젝트 목록", menu: "프로젝트", group: "진입" }}
      />,
    );
    expect(query.getByText("SCR-001")).toBeInTheDocument();
    expect(query.getByText("프로젝트 목록")).toBeInTheDocument();
    expect(query.getByText("프로젝트 · 진입")).toBeInTheDocument();
  });

  it("메뉴나 그룹이 없으면 그 자리를 비운다. 지어내지 않는다 (POL-004)", () => {
    render(<ScreenNode node={{ id: "SCR-009", title: "이름만 있는 화면" }} />);
    expect(query.queryByText("·")).toBeNull();
  });

  it("변형 셋이 서로 다른 꼴로 선다", () => {
    const { rerender } = render(<ScreenNode node={{ id: "SCR-001" }} />);
    const el = () => document.querySelector('[data-screen-node="SCR-001"]')!;
    expect(el().getAttribute("data-node-state")).toBe("default");
    rerender(<ScreenNode node={{ id: "SCR-001" }} highlighted />);
    expect(el().getAttribute("data-node-state")).toBe("highlighted");
    rerender(<ScreenNode node={{ id: "SCR-001" }} highlighted selected />);
    expect(el().getAttribute("data-node-state")).toBe("selected");
  });
});

describe("Base/BoundaryTag 18:1050", () => {
  it("Direction=Out은 '다른 묶음으로 나간다'를 보인다", () => {
    render(<BoundaryTag unitId="WU-002" refId="UF-012" direction="out" />);
    expect(query.getByText("WU-002 · UF-012")).toBeInTheDocument();
    expect(query.getByText("다른 묶음으로 나간다")).toBeInTheDocument();
  });

  it("Direction=In은 '다른 묶음에서 들어온다'를 보인다", () => {
    render(<BoundaryTag unitId="WU-002" refId="UF-012" direction="in" />);
    expect(query.getByText("다른 묶음에서 들어온다")).toBeInTheDocument();
  });

  it("누를 수 없다. 선에 붙는 꼬리표라 버튼이 아니다", () => {
    render(<BoundaryTag unitId="WU-002" direction="out" />);
    expect(query.queryAllByRole("button")).toHaveLength(0);
    expect(query.getByText("WU-002")).toBeInTheDocument();
  });

  it("지도는 켜지 않으면 꼬리표를 그리지 않는다. 시안 20:1095가 그렇다", () => {
    render(
      <ScreenMap
        nodes={built.screenNodes}
        edges={built.screenEdges}
        highlightGroupId="WU-002"
      />,
    );
    expect(document.querySelector("[data-boundary-tag]")).toBeNull();
  });

  it("켜면 묶음 테두리를 넘는 선에만 붙고 선은 그대로 27건이다", () => {
    render(
      <ScreenMap
        nodes={built.screenNodes}
        edges={built.screenEdges}
        highlightGroupId="WU-002"
        showBoundaryTags
      />,
    );
    const tags = [...document.querySelectorAll("[data-boundary-tag]")];
    expect(tags.length).toBeGreaterThan(0);
    expect(lines()).toHaveLength(27);
    // 묶음 안끼리 오가는 SCR-003 ↔ SCR-004에는 붙지 않는다.
    const inside = document.querySelector('[data-edge-label="SCR-003→SCR-004"]')!;
    expect(inside.querySelector("[data-boundary-tag]")).toBeNull();
    // 나가는 선과 들어오는 선의 방향이 다르다.
    expect(
      document
        .querySelector('[data-edge-label="SCR-003→SCR-008"] [data-boundary-tag]')!
        .getAttribute("data-boundary-direction"),
    ).toBe("out");
    expect(
      document
        .querySelector('[data-edge-label="SCR-002→SCR-003"] [data-boundary-tag]')!
        .getAttribute("data-boundary-direction"),
    ).toBe("in");
  });
});
