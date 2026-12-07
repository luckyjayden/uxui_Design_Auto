import { afterEach, describe, expect, it } from "vitest";
import JSZip from "jszip";
import {
  __setExportDepsForTest,
  areaLine,
  buildDeck,
  exportFlowPng,
  exportStoryboardPptx,
  packDeck,
  storyboardScreens,
  EXPORT_STATE,
  UNDRAWN_AREA,
} from "./exporter";
import { screen, screenFileIds } from "../data/load";

/* 내보내기의 뼈대를 본다. 그림을 찍는 일(html-to-image)은 jsdom에 캔버스가 없어
 * 갈아 끼우고, PPTX를 묶는 일(pptxgenjs)은 **실제로 돌려** 묶인 파일 안의 글자를 읽는다.
 * 저장소에는 아무것도 쓰지 않는다 — 내려받기도 갈아 끼운다. */

const P = "ux-ai-studio";
const SHOT = {
  // 1×1 흰 PNG
  dataUrl:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=",
  width: 1,
  height: 1,
};

afterEach(() => __setExportDepsForTest(null));

describe("장표의 뼈대 — 화면 한 장이 장표 한 장", () => {
  it("파일이 있는 화면마다 한 장이고 영역은 화면 파일의 차례 그대로다", () => {
    const deck = buildDeck(P);
    expect(deck.slides.map((s) => s.screenId)).toEqual(storyboardScreens(P));
    expect(deck.slides).toHaveLength(screenFileIds(P).length);
    for (const s of deck.slides) {
      expect(s.areas.map((a) => a.id)).toEqual(screen(P, s.screenId)!.areas.map((a) => a.id));
    }
  });

  it("그리지 못한 영역은 비우지 않고 '그리지 못한 영역'을 글자 그대로 적는다 (POL-017)", () => {
    const line = areaLine({
      id: "SCR-001-A09",
      title: "없는 블록 자리",
      blockId: "BRQ-9999",
      drawn: false,
      description: [],
      exceptions: [],
    });
    expect(line).toContain(UNDRAWN_AREA);
    expect(UNDRAWN_AREA).toBe("그리지 못한 영역");
    // 지금 저장소의 영역은 블록이 다 있어 그 글이 서지 않는다.
    expect(buildDeck(P).slides.flatMap((s) => s.areas).every((a) => a.drawn)).toBe(true);
  });

  it("화면 파일이 없는 프로젝트는 '내보낼 것 없음'이다", async () => {
    expect(await exportStoryboardPptx("없는프로젝트")).toBe(EXPORT_STATE.empty);
  });

  it("다이어그램 자리가 화면에 없으면 PNG도 '내보낼 것 없음'이다", async () => {
    expect(await exportFlowPng(P, "WU-001")).toBe(EXPORT_STATE.empty);
  });
});

describe("pptxgenjs로 실제로 묶는다", () => {
  it("묶인 PPTX 안에 화면 제목과 영역 줄, 그리지 못한 영역이 글자로 들어 있다", async () => {
    const deck = buildDeck(P);
    for (const s of deck.slides) s.shot = SHOT;
    // 한 장에 블록이 없는 영역을 하나 끼운다. 그 자리가 비지 않고 글로 남아야 한다.
    deck.slides[0].areas.push({
      id: "SCR-001-A99",
      title: "없는 블록 자리",
      blockId: "BRQ-9999",
      drawn: false,
      description: ["시험이 끼운 줄"],
      exceptions: [],
    });
    const out = await packDeck(deck);
    expect(out.size).toBeGreaterThan(0);
    const zip = await JSZip.loadAsync(await out.arrayBuffer());
    const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    expect(slides).toHaveLength(deck.slides.length);
    const first = await zip.file("ppt/slides/slide1.xml")!.async("string");
    expect(first).toContain(deck.slides[0].screenId);
    expect(first).toContain(UNDRAWN_AREA);
    expect(first).toContain("시험이 끼운 줄");
  });

  it("묶은 파일은 내려받기로만 넘긴다 — 이름이 .pptx다", async () => {
    const names: string[] = [];
    __setExportDepsForTest({
      captureScreen: async () => SHOT,
      save: (_d, name) => names.push(name),
    });
    expect(await exportStoryboardPptx(P)).toBe(EXPORT_STATE.done);
    expect(names).toEqual([`${P}-storyboard.pptx`]);
  });
});
