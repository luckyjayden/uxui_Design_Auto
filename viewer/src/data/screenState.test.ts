import { describe, expect, it } from "vitest";
import { ALL_SCOPE, buildState, screenLinksFor } from "./screenState";
import { read, screen, screenIds, status } from "./load";

/** status.json이 적은 그 작업 단위의 화면설계서 상태. 시험이 값을 박아 두지 않는다. */
function unitStateOfSb(id: string): string {
  const rows = status(P).find((r) => r.doc === "SB")?.work_units ?? [];
  return rows.find((r) => r.id === id)?.state ?? "대기";
}

/* 화면 파일의 state 키가 저장소 데이터로 채워지는지 본다.
 * 파이프라인 v2의 08 Wireframe Rendering이 하는 일이다. */

const P = "ux-ai-studio";

describe("buildState — 화면 파일의 키를 하나도 빠뜨리지 않는다", () => {
  it("여덟 화면 모두 선언된 키를 그대로 갖는다", () => {
    for (const id of screenIds(P)) {
      const declared = Object.keys(screen(P, id)!.state);
      const built = buildState(P, id);
      for (const k of declared) {
        expect(built, `${id}의 ${k}`).toHaveProperty(k);
      }
    }
  });

  it("설계에 없는 키를 함부로 더하지 않는다 — 더한 것은 블록이 쓰는 곁값뿐", () => {
    const extra = new Set<string>();
    for (const id of screenIds(P)) {
      const declared = new Set(Object.keys(screen(P, id)!.state));
      for (const k of Object.keys(buildState(P, id))) {
        if (!declared.has(k)) extra.add(k);
      }
    }
    // 화면 파일에 자리가 없어 더한 것들. 늘어나면 설계에 되돌려야 한다.
    expect([...extra].sort()).toEqual([
      "currentIndex",
      "waitingOthers",
      "waitingTitle",
    ]);
  });
});

describe("buildState — 저장소에서 읽은 값만 넣는다 (POL-004)", () => {
  it("SCR-001은 프로젝트를 저장소에서 센다", () => {
    const s = buildState(P, "SCR-001") as { projects: { id: string; stages: string[] }[] };
    expect(s.projects).toHaveLength(1);
    expect(s.projects[0].id).toBe(P);
    expect(s.projects[0].stages).toHaveLength(7);
  });

  it("프로젝트 이름을 지어내지 않는다. project.json에 이름 칸이 없다", () => {
    const s = buildState(P, "SCR-001") as { projects: { name: string }[] };
    expect(s.projects[0].name).toBe(P);
  });

  it("SCR-002의 일곱 단계가 status.json에서 온다", () => {
    const s = buildState(P, "SCR-002") as {
      stages: { id: string; name: string; docs?: unknown[] }[];
    };
    expect(s.stages.map((x) => x.id)).toEqual([
      "project", "requirements", "policy", "flow", "ia", "screen", "qa",
    ]);
    // 플로우 단계만 두 문서를 한 칸으로 묶는다(POL-006)
    expect(s.stages.find((x) => x.id === "flow")?.docs).toHaveLength(2);
    expect(s.stages.find((x) => x.id === "policy")?.docs).toBeUndefined();
  });

  it("SCR-003은 고른 문서의 항목을 읽는다", () => {
    const req = buildState(P, "SCR-003", { docCode: "REQ" }) as { items: unknown[] };
    const pol = buildState(P, "SCR-003", { docCode: "POL" }) as { items: unknown[] };
    expect(req.items).toHaveLength(21);
    expect(pol.items).toHaveLength(22);
  });

  it("SCR-003의 참조는 양쪽으로 본다", () => {
    const s = buildState(P, "SCR-003", { docCode: "POL", selectedItemId: "POL-005" }) as {
      parentRefs: { items: { id: string }[] };
      childRefs: { items: { id: string }[] };
    };
    // POL-005는 REQ를 가리키고(상위), POL-006이 POL-005를 가리킨다(하위)
    expect(s.parentRefs.items.length).toBeGreaterThan(0);
    expect(s.childRefs.items.length).toBeGreaterThan(0);
  });

  it("SCR-004는 유저·워크 플로우를 갈아 끼운다", () => {
    const uf = buildState(P, "SCR-004", { flowKind: "user", scopeId: ALL_SCOPE }) as {
      nodes: unknown[];
    };
    const wf = buildState(P, "SCR-004", { flowKind: "work", scopeId: ALL_SCOPE }) as {
      nodes: unknown[];
    };
    expect(uf.nodes).toHaveLength(47);
    expect(wf.nodes).toHaveLength(47);
  });

  it("SCR-004의 연결 66개가 모두 정책을 가진다", () => {
    const s = buildState(P, "SCR-004", { flowKind: "user", scopeId: ALL_SCOPE }) as {
      edges: { policy: string | null }[];
    };
    expect(s.edges).toHaveLength(66);
    expect(s.edges.every((e) => e.policy)).toBe(true);
  });

  /* A08 범위 고르개. 묶는 규칙은 ia.json의 flow_scope가 쥐고 뷰어는 읽기만 한다. */
  it("SCR-004의 범위 고르개는 work_units과 '전체'로 만든다", () => {
    const s = buildState(P, "SCR-004") as {
      scopes: { id: string; count: number | null }[];
      scopeId: string;
    };
    expect(s.scopes.map((x) => x.id)).toEqual([
      "WU-001", "WU-002", "WU-003", "WU-004", "WU-005", ALL_SCOPE,
    ]);
    // 기본값은 첫 묶음이다(R7). 열자마자 47단계가 펼쳐지지 않는다.
    expect(s.scopeId).toBe("WU-001");
    // 수는 flow_scope.counts.nodes에 적힌 값이고 뷰어가 세지 않는다(REQ-020).
    expect(s.scopes.map((x) => x.count)).toEqual([16, 13, 8, 7, 4, 47]);
  });

  it("고른 범위의 단계와 선만 그린다. 수는 ia.json이 적은 것과 같다", () => {
    const s = buildState(P, "SCR-004", { scopeId: "WU-001" }) as {
      nodes: unknown[];
      edges: unknown[];
    };
    expect(s.nodes).toHaveLength(16);
    expect(s.edges).toHaveLength(16);
  });

  it("경계를 넘는 선은 지우지 않고 꼬리표로 남긴다 (R5)", () => {
    const s = buildState(P, "SCR-004", { scopeId: "WU-001" }) as {
      boundaryTags: { direction: string; unitId: string }[];
    };
    // WU-001은 나가는 선 6개, 들어오는 선 8개다.
    expect(s.boundaryTags.filter((t) => t.direction === "out")).toHaveLength(6);
    expect(s.boundaryTags.filter((t) => t.direction === "in")).toHaveLength(8);
  });

  it("'전체'를 고르면 꼬리표가 하나도 없다", () => {
    const s = buildState(P, "SCR-004", { scopeId: ALL_SCOPE }) as {
      boundaryTags: unknown[];
    };
    expect(s.boundaryTags).toEqual([]);
  });

  it("SCR-005는 화면 여덟과 고른 화면의 영역을 읽는다", () => {
    const s = buildState(P, "SCR-005", { screenId: "SCR-005" }) as {
      screens: unknown[];
      screenAreas: unknown[];
    };
    expect(s.screens).toHaveLength(8);
    expect(s.screenAreas).toHaveLength(9);
  });

  it("SCR-005는 고른 영역의 디스크립션·예외를 끌어낸다", () => {
    const s = buildState(P, "SCR-005", {
      screenId: "SCR-005",
      selectedAreaId: "SCR-005-A03",
    }) as { areaDescription: string[]; areaExceptions: string[] };
    expect(s.areaDescription.length).toBeGreaterThan(0);
    expect(s.areaExceptions.length).toBeGreaterThan(0);
  });

  it("SCR-006은 validation.json의 규칙 일곱을 읽는다", () => {
    const s = buildState(P, "SCR-006") as {
      rules: { id: string; verdict: string }[];
      summary: { id: string; value: unknown }[];
    };
    expect(s.rules).toHaveLength(7);
    expect(s.summary.find((m) => m.id === "passed")?.value).toBe(6);
    expect(s.summary.find((m) => m.id === "failed")?.value).toBe(1);
  });

  it("SCR-006은 판정을 다시 매기지 않는다. validation.json 그대로다", () => {
    const s = buildState(P, "SCR-006") as { rules: { id: string; verdict: string }[] };
    expect(s.rules.find((r) => r.id === "QA-06")?.verdict).toBe("실패");
    expect(s.rules.find((r) => r.id === "QA-01")?.verdict).toBe("통과");
  });

  it("SCR-007은 changes.json의 변경과 판정을 그대로 쓴다 (POL-019)", () => {
    const s = buildState(P, "SCR-007") as {
      changes: unknown[];
      needsFix: { items: unknown[] };
      needsReview: { items: unknown[] };
    };
    /* 맞댈 것은 **저장소의 changes.json**이다. 건수를 시험에 박아 두면 변경이
     * 쌓일 때마다 시험이 틀리거나, 뷰어가 기록을 빠뜨려도 숫자만 맞으면 통과한다.
     * 빠뜨리지도 지어내지도 않았는지는 ID를 차례까지 맞대어야 보인다(POL-004). */
    const file = read<{ items?: { change_id?: string }[] }>(P, "_meta/changes.json")?.items ?? [];
    expect(file.length).toBeGreaterThan(0); // 읽지 못해 빈 것끼리 같아지는 것을 막는다
    expect((s.changes as { id: string }[]).map((c) => c.id)).toEqual(
      file.map((c) => c.change_id ?? ""),
    );
    expect(s.needsFix.items.length).toBeGreaterThan(0);
    expect(s.needsReview.items.length).toBeGreaterThan(0);
  });
});

/* SCR-008 정보 구조도 지도. 09 impl-qa가 BUILDERS에 이 화면이 없어 counts가
 * {}로 남고 A02가 던진다고 짚은 자리다. 수는 전부 ia.json에서 세어 온다. */
describe("buildState — SCR-008은 ia.json을 구조로 읽는다", () => {
  it("counts는 배열이고 수는 파일에서 센 것이다 (REQ-020)", () => {
    const s = buildState(P, "SCR-008") as {
      counts: { id: string; value: number | null }[];
    };
    expect(Array.isArray(s.counts)).toBe(true);
    expect(s.counts.map((m) => m.id)).toEqual(["screens", "transitions", "workUnits"]);
    expect(s.counts.map((m) => m.value)).toEqual([8, 27, 5]);
  });

  it("화면 카드와 화살표를 items·transitions 그대로 만든다", () => {
    const s = buildState(P, "SCR-008") as {
      screenNodes: { id: string; menu: string | null; unitId: string | null }[];
      screenEdges: { from: string; to: string; broken: boolean }[];
    };
    expect(s.screenNodes).toHaveLength(8);
    expect(s.screenNodes[0]).toMatchObject({ id: "SCR-001", unitId: "WU-001" });
    expect(s.screenEdges).toHaveLength(27);
    // 지금 ia.json에서는 이동 전부의 대상이 실재한다.
    expect(s.screenEdges.every((e) => !e.broken)).toBe(true);
  });

  it("고르지 않았으면 카드도 이동 목록도 비어 있다", () => {
    const s = buildState(P, "SCR-008") as {
      selectedScreenCard: unknown;
      selectedScreenState: unknown;
      screenLinks: unknown[];
      outgoingTransitions: { items: unknown[] };
      incomingTransitions: { items: unknown[] };
    };
    expect(s.selectedScreenCard).toBeNull();
    expect(s.selectedScreenState).toBeNull();
    expect(s.screenLinks).toEqual([]);
    expect(s.outgoingTransitions.items).toEqual([]);
    expect(s.incomingTransitions.items).toEqual([]);
  });

  it("화면을 고르면 카드·상태·나가는 길·양쪽 이동이 함께 선다", () => {
    const s = buildState(P, "SCR-008", { selectedScreenId: "SCR-003" }) as {
      selectedScreenCard: { title: string; meta: string[] };
      selectedScreenState: string;
      screenLinks: { label: string }[];
      outgoingTransitions: { items: { id: string; sub: string }[] };
      incomingTransitions: { items: { id: string }[] };
    };
    expect(s.selectedScreenCard.title).toContain("SCR-003");
    expect(s.selectedScreenCard.meta.join(" ")).toContain("WU-002");
    expect(s.selectedScreenState).toBe(
      unitStateOfSb("WU-002"),
    );
    expect(s.screenLinks.map((l) => l.label)).toEqual(["화면설계서 보기", "항목으로 읽기"]);
    // SCR-003은 나가는 이동 넷, 들어오는 이동 넷이다.
    expect(s.outgoingTransitions.items.map((i) => i.id)).toEqual([
      "SCR-004", "SCR-005", "SCR-002", "SCR-008",
    ]);
    expect(s.incomingTransitions.items.length).toBeGreaterThan(0);
  });

  it("작업 단위 묶음은 work_units 차례 그대로이고 상태는 status.json에서 읽는다", () => {
    const s = buildState(P, "SCR-008") as {
      workUnits: { id: string; state: string; screens: { id: string }[] }[];
    };
    expect(s.workUnits.map((u) => u.id)).toEqual([
      "WU-001", "WU-002", "WU-003", "WU-004", "WU-005",
    ]);
    expect(s.workUnits.find((u) => u.id === "WU-005")?.screens.map((x) => x.id)).toEqual([
      "SCR-008",
    ]);
    expect(s.workUnits.every((u) => typeof u.state === "string")).toBe(true);
  });

  it("나가는 길은 화면 파일이 있을 때만 누를 수 있다 (POL-004)", () => {
    const ok = screenLinksFor(P, "SCR-003");
    expect(ok[0].disabled).toBe(false);
    const none = screenLinksFor(P, "SCR-999");
    expect(none[0].disabled).toBe(true);
    expect(none[0].reason).toBe("아직 만들어지지 않았습니다");
    expect(screenLinksFor(P, null)).toEqual([]);
  });

  it("ia.json이 없는 프로젝트는 수를 0으로 지어내지 않는다", () => {
    const s = buildState("없는프로젝트", "SCR-008") as {
      counts: { value: number | null; errorKind?: string; errorPath?: string }[];
    };
    expect(s.counts.map((m) => m.value)).toEqual([null, null, null]);
    // 칸마다 '읽지 못했습니다'와 그 파일 경로가 선다. 0을 만들지 않는다(A02 예외).
    expect(s.counts.map((m) => m.errorKind)).toEqual(["missing", "missing", "missing"]);
    expect(s.counts[0].errorPath).toBe("projects/없는프로젝트/ia.json");
  });
});

describe("buildState — 없는 것은 비운다. 지어내지 않는다", () => {
  it("고른 것이 없으면 딸린 값도 비어 있다", () => {
    const s = buildState(P, "SCR-006") as { ruleDetail: unknown; ruleVerdict: unknown };
    expect(s.ruleDetail).toBeNull();
    expect(s.ruleVerdict).toBeNull();
  });

  it("열린 PR은 조회하지 않으므로 늘 비어 있다 (MVP 밖)", () => {
    const s = buildState(P, "SCR-002") as { pullRequests: unknown[] };
    expect(s.pullRequests).toEqual([]);
  });

  it("없는 프로젝트는 죽지 않고 빈 값을 돌려준다", () => {
    const s = buildState("없는프로젝트", "SCR-003") as { items: unknown[] };
    expect(s.items).toEqual([]);
  });
});
