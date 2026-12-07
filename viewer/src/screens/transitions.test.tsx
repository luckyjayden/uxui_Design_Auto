import { describe, expect, it } from "vitest";
import { render, screen as query, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { ScreenView } from "./ScreenView";
import { DECIDED_HANDLERS, HOPS, docCodeOf, pathTo, targetOf, wire, wiredAreas } from "./transitions";
import { screen as loadScreen, screenIds, transitions } from "../data/load";

/* 08의 완료 조건이다.
 *
 *   "ia.json의 이동 27건이 라우팅으로 걸려 있는가. 그 trigger를 눌러 그 화면으로
 *    가는 길이 코드에 있는가"
 *
 * 앞의 묶음은 **표가 저장소와 같은지**를, 뒤의 묶음은 **눌러서 정말 가는지**를 본다.
 * 표만 맞고 눌러지지 않으면 render.json이 거짓이 된다. */

const P = "ux-ai-studio";

/* ---------------------------------------------------------------- 표 */

describe("HOPS — ia.json에 적힌 길과 글자까지 같다", () => {
  const repo = transitions(P);

  it("수가 같다", () => {
    expect(HOPS).toHaveLength(repo.length);
    expect(repo).toHaveLength(27);
  });

  /* POL-022는 목록과 지도를 오가는 길을 한 쌍으로 두라고 한다. 들어가는 길 둘이
   * 모두 끊겨 있던 자리라 쌍이 서는지를 따로 본다. */
  it("목록 ↔ 지도가 한 쌍으로 선다 (POL-022)", () => {
    const into = HOPS.filter((h) => h.to === "SCR-008");
    expect(into.map((h) => h.from).sort()).toEqual(["SCR-002", "SCR-003"]);
    // SCR-003의 '구조로 보기'와 짝이 되는 '항목으로 읽기'가 지도에 있다.
    expect(
      HOPS.some((h) => h.from === "SCR-008" && h.to === "SCR-003"),
    ).toBe(true);
  });

  it("저장소의 줄이 하나도 빠지지 않는다", () => {
    const wired = new Set(HOPS.map((h) => `${h.from}|${h.to}|${h.trigger}`));
    for (const t of repo) {
      expect(wired.has(`${t.from}|${t.to}|${t.trigger}`)).toBe(true);
    }
  });

  it("저장소에 없는 길을 만들어 두지 않는다", () => {
    const known = new Set(repo.map((t) => `${t.from}|${t.to}|${t.trigger}`));
    for (const h of HOPS) {
      expect(known.has(`${h.from}|${h.to}|${h.trigger}`)).toBe(true);
    }
  });

  it("같은 곳으로 가도 trigger가 다르면 두 길이다", () => {
    const back = HOPS.filter((h) => h.from === "SCR-006" && h.to === "SCR-002");
    expect(back).toHaveLength(2);
    expect(new Set(back.map((h) => h.area)).size).toBe(2);
  });

  it("방아쇠가 달린 영역이 그 화면에 실제로 있다", () => {
    for (const h of HOPS) {
      const areas = loadScreen(P, h.from)!.areas.map((a) => a.id);
      expect(areas).toContain(h.area);
    }
  });

  /* 걸린 영역은 셋 가운데 하나다. ① HOPS에 적힌 이동의 방아쇠, ② 화면 파일 props에
   * 이미 있는 핸들러 자리(탭 바꾸기·다시 시도 따위)에 같은 화면 안의 일을 끼운 것,
   * ③ 2026-12-04 결정으로 08이 채우는 핸들러(DECIDED_HANDLERS). 이 밖은 없다. */
  it("길이 걸린 영역은 HOPS·설계 props·결정된 핸들러 가운데 하나다", () => {
    const inTable = new Set(HOPS.map((h) => h.area));
    const nav = { projectId: P, screenId: "", ui: {}, go: () => {}, set: () => {} };
    for (const id of wiredAreas()) {
      if (inTable.has(id)) continue;
      const sid = id.slice(0, 7);
      const area = loadScreen(P, sid)!.areas.find((a) => a.id === id)!;
      const keys = Object.keys(wire(area, { ...nav, screenId: sid }) ?? {});
      const allowed = [...Object.keys(area.props), ...(DECIDED_HANDLERS[id] ?? [])];
      for (const k of keys) expect(allowed, `${id}.${k}`).toContain(k);
    }
  });
});

describe("pathTo — 라우터가 잡은 경로와 같다", () => {
  it("입구만 화면 ID가 주소에 없다", () => {
    expect(pathTo(P, "SCR-001")).toBe(`/${P}`);
    expect(pathTo(P, "SCR-005")).toBe(`/${P}/SCR-005`);
  });

  it("화면 여덟 장이 모두 주소를 갖는다", () => {
    for (const id of screenIds(P)) expect(pathTo(P, id)).toContain(P);
  });
});

/* ---------------------------------------------------------------- ID로 갈 곳 */

describe("targetOf — ID의 종류가 갈 곳을 정한다", () => {
  it("문서 항목은 문서 보기로", () => {
    expect(targetOf("REQ-001")).toEqual({
      to: "SCR-003",
      carry: { docCode: "REQ", selectedItemId: "REQ-001" },
    });
  });

  it("플로우 단계는 플로우 미리보기로", () => {
    expect(targetOf("UF-012")?.to).toBe("SCR-004");
    expect(targetOf("WF-012")?.carry).toMatchObject({ flowKind: "work" });
  });

  it("화면 ID는 화면설계서 뷰어로, 영역 ID면 그 영역을 고른 채로", () => {
    expect(targetOf("SCR-005")).toEqual({
      to: "SCR-005",
      carry: { screenId: "SCR-005", selectedAreaId: null },
    });
    expect(targetOf("SCR-005-A03")?.carry).toEqual({
      screenId: "SCR-005",
      selectedAreaId: "SCR-005-A03",
    });
  });

  it("검증이 문서 코드만 가리키면 그 문서를 연다", () => {
    expect(docCodeOf("POL")).toBe("POL");
    expect(targetOf("POL")).toEqual({ to: "SCR-003", carry: { docCode: "POL" } });
  });

  it("갈 곳이 없는 ID는 길을 만들어 내지 않는다", () => {
    expect(targetOf("BRQ-0008")).toBeNull();
    expect(docCodeOf("BLK-0001")).toBeNull();
  });
});

/* ---------------------------------------------------------------- 눌러 본다 */

function Where() {
  const loc = useLocation();
  return <output data-testid="where">{loc.pathname}</output>;
}

/** 그 화면을 열고 주소를 지켜본다. 돌아온 값으로 지금 주소를 읽는다.
 *
 * `carry`는 **다른 화면에서 들고 들어온 것**이다. 블록이 아직 없어 화면 안에서
 * 고를 수 없는 자리(SCR-008의 지도)를 그 화면이 이미 고른 상태로 세운다. */
function open(screenId: string, carry?: Record<string, unknown>) {
  const start = { pathname: pathTo(P, screenId), state: carry ?? null };
  const view = render(
    <MemoryRouter initialEntries={[start]}>
      <Where />
      <Routes>
        <Route path=":projectId" element={<ScreenView screenId="SCR-001" />} />
        {screenIds(P).map((id) => (
          <Route key={id} path={`:projectId/${id}`} element={<ScreenView screenId={id} />} />
        ))}
      </Routes>
    </MemoryRouter>,
  );
  return {
    ...view,
    at: () => query.getByTestId("where").textContent,
    /** 그 영역 안에서만 찾는다. 같은 ID가 다른 영역에도 보이기 때문이다. */
    area: (areaId: string) =>
      within(view.container.querySelector(`[data-area-id="${areaId}"]`) as HTMLElement),
  };
}

describe("걸린 길을 눌러 본다 — 화면이 실제로 바뀐다", () => {
  it("SCR-001: 프로젝트 카드를 누르면 진행 현황으로 간다", () => {
    const v = open("SCR-001");
    fireEvent.click(v.container.querySelector(`[data-project-id="${P}"]`)!);
    expect(v.at()).toBe(`/${P}/SCR-002`);
  });

  it("SCR-002: 머리의 뒤로가기로 목록으로 돌아간다", () => {
    const v = open("SCR-002");
    fireEvent.click(query.getAllByLabelText("뒤로가기")[0]);
    expect(v.at()).toBe(`/${P}`);
  });

  it("SCR-002: 단계를 고르고 '문서 보기'를 누르면 그 문서의 화면으로 간다", () => {
    const v = open("SCR-002");
    fireEvent.click(query.getByText("정책서"));
    fireEvent.click(query.getByText("문서 보기"));
    expect(v.at()).toBe(`/${P}/SCR-003`);
  });

  it("SCR-002: 플로우 단계를 고르면 '문서 보기'가 플로우 미리보기로 간다", () => {
    const v = open("SCR-002");
    fireEvent.click(query.getByText("유저·워크 플로우"));
    fireEvent.click(query.getByText("문서 보기"));
    expect(v.at()).toBe(`/${P}/SCR-004`);
  });

  it("SCR-002: 화면설계서 단계는 화면설계서 뷰어로", () => {
    const v = open("SCR-002");
    fireEvent.click(query.getByText("화면설계서"));
    fireEvent.click(query.getByText("문서 보기"));
    expect(v.at()).toBe(`/${P}/SCR-005`);
  });

  it("SCR-002: 검증 단계는 검증 결과로", () => {
    const v = open("SCR-002");
    fireEvent.click(query.getAllByText("검증")[0]);
    fireEvent.click(query.getByText("문서 보기"));
    expect(v.at()).toBe(`/${P}/SCR-006`);
  });

  it("SCR-002: 읽을 문서가 없는 단계에는 '문서 보기'를 두지 않는다", () => {
    open("SCR-002");
    fireEvent.click(query.getByText("프로젝트 정의서"));
    expect(query.queryByText("문서 보기")).not.toBeInTheDocument();
  });

  it("SCR-003: 참조 패널의 화면(SCR) 항목을 누르면 화면설계서 뷰어로 간다", () => {
    const v = open("SCR-003");
    // REQ 항목 하나를 고르면 그것을 가리키는 하위 항목이 참조 패널에 나온다.
    fireEvent.click(v.area("SCR-003-A03").getByText("프로젝트 목록 조회"));
    fireEvent.click(v.area("SCR-003-A04").getByText("SCR-001"));
    expect(v.at()).toBe(`/${P}/SCR-005`);
  });

  it("SCR-003: 머리의 뒤로가기로 진행 현황으로 돌아간다", () => {
    const v = open("SCR-003");
    fireEvent.click(query.getAllByLabelText("뒤로가기")[0]);
    expect(v.at()).toBe(`/${P}/SCR-002`);
  });

  it("SCR-004: 분기에 걸린 정책 ID를 누르면 그 정책 항목으로 간다", () => {
    const v = open("SCR-004");
    fireEvent.click(v.area("SCR-004-A04").getAllByText("POL-008")[0]);
    expect(v.at()).toBe(`/${P}/SCR-003`);
  });

  it("SCR-004: 머리의 뒤로가기로 진행 현황으로 돌아간다", () => {
    const v = open("SCR-004");
    fireEvent.click(query.getAllByLabelText("뒤로가기")[0]);
    expect(v.at()).toBe(`/${P}/SCR-002`);
  });

  it("SCR-005: 영역에 걸린 정책·요구사항 ID를 누르면 문서 보기로 간다", () => {
    const v = open("SCR-005");
    // 영역을 하나 고르면 A05에 그 영역의 요구사항·정책이 나온다.
    fireEvent.click(v.area("SCR-005-A03").getByText("프로젝트 카드 목록"));
    fireEvent.click(v.area("SCR-005-A05").getAllByText("POL-008")[0]);
    expect(v.at()).toBe(`/${P}/SCR-003`);
  });

  it("SCR-005: 머리의 뒤로가기로 진행 현황으로 돌아간다", () => {
    const v = open("SCR-005");
    fireEvent.click(query.getAllByLabelText("뒤로가기")[0]);
    expect(v.at()).toBe(`/${P}/SCR-002`);
  });

  /* 눌러 볼 ID는 validation.json이 그때그때 적은 것이라 글자를 박아 두지 않는다.
   * 지금 QA-06의 문서 대상은 `SB`·`QA`이고 POL 항목은 없다. 어느 ID든 `targetOf`가
   * 가리키는 화면으로 가면 A05의 onSelect가 제대로 걸린 것이다. */
  it("SCR-006: 실패 항목의 문서 항목 ID를 누르면 그 ID가 가리키는 화면으로 간다", () => {
    const v = open("SCR-006");
    const row = v.container.querySelector('[data-area-id="SCR-006-A05"] [data-ref-id]');
    const id = row!.getAttribute("data-ref-id")!;
    const to = targetOf(id)!.to;
    fireEvent.click(row!);
    expect(v.at()).toBe(pathTo(P, to));
  });

  it("SCR-006: 실패 항목의 화면·작업 단위 ID를 누르면 화면설계서 뷰어로 간다", () => {
    const v = open("SCR-006");
    fireEvent.click(v.area("SCR-006-A05").getAllByText("WU-001")[0]);
    expect(v.at()).toBe(`/${P}/SCR-005`);
  });

  it("SCR-006: '변경 영향 보기'를 누르면 변경 영향으로 간다", () => {
    const v = open("SCR-006");
    fireEvent.click(query.getByText("변경 영향 보기"));
    expect(v.at()).toBe(`/${P}/SCR-007`);
  });

  it("SCR-006: 머리의 뒤로가기로 진행 현황으로 돌아간다", () => {
    const v = open("SCR-006");
    fireEvent.click(query.getAllByLabelText("뒤로가기")[0]);
    expect(v.at()).toBe(`/${P}/SCR-002`);
  });

  it("SCR-007: 머리의 뒤로가기로 진행 현황으로 돌아간다", () => {
    const v = open("SCR-007");
    fireEvent.click(query.getAllByLabelText("뒤로가기")[0]);
    expect(v.at()).toBe(`/${P}/SCR-002`);
  });
});

/* POL-022가 한 쌍으로 두라고 한 목록 ↔ 지도. 들어가는 길 둘이 모두 끊겨 있어
 * SCR-008이 주소를 직접 치지 않으면 닿을 수 없던 자리다. */
describe("목록 ↔ 지도를 오간다 (POL-022)", () => {
  it("SCR-002: 정보 구조도 단계 카드에만 '구조로 보기'가 붙고 지도로 간다", () => {
    const v = open("SCR-002");
    fireEvent.click(query.getByText("정보 구조도"));
    fireEvent.click(query.getByText("구조로 보기"));
    expect(v.at()).toBe(`/${P}/SCR-008`);
  });

  it("SCR-002: 다른 단계를 고르면 '구조로 보기'를 보이지 않는다", () => {
    open("SCR-002");
    fireEvent.click(query.getByText("정책서"));
    expect(query.queryByText("구조로 보기")).not.toBeInTheDocument();
  });

  it("SCR-008: 머리의 뒤로가기로 진행 현황으로 돌아간다", () => {
    const v = open("SCR-008");
    fireEvent.click(query.getAllByLabelText("뒤로가기")[0]);
    expect(v.at()).toBe(`/${P}/SCR-002`);
  });

  it("SCR-008: 고른 화면 카드의 '화면설계서 보기'로 화면설계서 뷰어에 간다", () => {
    const v = open("SCR-008", { selectedScreenId: "SCR-003" });
    fireEvent.click(v.area("SCR-008-A04").getByText("화면설계서 보기"));
    expect(v.at()).toBe(`/${P}/SCR-005`);
  });

  it("SCR-008: 같은 카드의 '항목으로 읽기'로 문서 보기에 간다", () => {
    const v = open("SCR-008", { selectedScreenId: "SCR-003" });
    fireEvent.click(v.area("SCR-008-A04").getByText("항목으로 읽기"));
    expect(v.at()).toBe(`/${P}/SCR-003`);
  });

  it("SCR-008: 화면을 고르지 않았으면 나가는 길이 하나도 서지 않는다", () => {
    const v = open("SCR-008");
    expect(v.area("SCR-008-A04").queryByText("화면설계서 보기")).not.toBeInTheDocument();
    expect(v.area("SCR-008-A04").getByText("고른 화면이 없습니다")).toBeInTheDocument();
  });

  it("SCR-008: 이동 줄을 눌러도 화면을 떠나지 않는다. 고른 카드만 옮긴다", () => {
    const v = open("SCR-008", { selectedScreenId: "SCR-003" });
    fireEvent.click(
      v.container.querySelector('[data-area-id="SCR-008-A05"] [data-ref-id="SCR-004"]')!,
    );
    expect(v.at()).toBe(`/${P}/SCR-008`);
    expect(v.area("SCR-008-A04").getByText(/SCR-004/)).toBeInTheDocument();
  });
});

describe("미리보기는 길을 걸지 않는다", () => {
  it("SCR-005 안의 와이어프레임에서 영역을 골라도 화면이 바뀌지 않는다", () => {
    const v = open("SCR-005");
    // 안쪽이 그리는 것은 '설계'이지 사람이 쓰는 화면이 아니다. 영역을 고르면
    // 그 영역의 디스크립션이 옆에 설 뿐이고 뷰어는 그 자리에 그대로 있다.
    fireEvent.click(v.area("SCR-005-A03").getByText("프로젝트 카드 목록"));
    expect(v.at()).toBe(`/${P}/SCR-005`);
  });

  it("미리보기 안의 블록에는 옮겨 가는 길이 걸리지 않는다", () => {
    const v = open("SCR-005");
    const inner = v.container.querySelector('[data-area-id="SCR-005-A03"]')!;
    // 바깥 SCR-001-A02는 누르면 진행 현황으로 가지만, 미리보기 안의 같은
    // 영역에는 그 길이 없다. 미리보기의 previewState는 화면 파일의 초기값이다.
    expect(inner.querySelector(`[data-project-id]`)).toBeNull();
  });
});
