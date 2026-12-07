import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { screen, screenFileIds, screenIds, type Area } from "../data/load";
import { lookup } from "./blockRegistry";
import { Wireframe } from "./Wireframe";

/* 내보내기 — SCR-004-A05 유저 플로우 PNG · SCR-005-A07 화면설계서 PPTX.
 *
 * 2026-12-04 사람이 정했다 — PNG·PPTX 내보내기를 MVP로 실제로 만든다.
 *
 * 지키는 것
 *   - **파일은 브라우저의 내려받기로만 넘긴다.** 저장소에 쓰지 않는다(POL-034, WF-029·WF-030).
 *     `<a download>`를 눌러 주는 것이 전부다.
 *   - **바깥으로 나가는 호출이 없다.** 그림은 번들된 html-to-image가 화면의 DOM을 그대로
 *     캔버스에 옮기고, PPTX는 번들된 pptxgenjs가 메모리에서 묶는다. 이미지는 data URL로만
 *     건넨다 — pptxgenjs가 주소로 이미지를 가져오는 길(XHR)을 타지 않는다.
 *   - **보이던 그대로 담는다.** PNG는 화면의 A03 다이어그램 DOM을 찍는다(POL-013). PPTX의
 *     화면 그림은 SCR-005-A03 와이어프레임(BRQ-0011)과 같은 컴포넌트·같은 previewState로
 *     그린 것이다. 뷰어가 다시 만들어 내지 않는다.
 *   - **그리지 못한 영역을 비우지 않는다.** 블록을 찾지 못한 영역은 장표의 영역 줄에
 *     '그리지 못한 영역'을 글자 그대로 적는다(POL-017, SCR-005-A07 예외).
 *
 * 결과는 워크 플로우가 판정한 셋(WF-018·WF-023) 가운데 하나다. BRQ-0010이 그 글자를 받는다. */

/** exportState의 값. 화면 파일의 '대기'와 WF-018·WF-023의 결과 셋. */
export const EXPORT_STATE = {
  idle: "대기",
  running: "내보내는 중",
  done: "내려받음",
  failed: "내보내지 못함",
  empty: "내보낼 것 없음",
} as const;

export type ExportResult =
  | typeof EXPORT_STATE.done
  | typeof EXPORT_STATE.failed
  | typeof EXPORT_STATE.empty;

/** 장표의 영역 줄에서 그리지 못한 영역 자리에 넣는 글. 화면 파일 예외 그대로다. */
export const UNDRAWN_AREA = "그리지 못한 영역";

/** 찍은 그림 하나. */
export interface Shot {
  dataUrl: string;
  width: number;
  height: number;
}

/** 바깥에 기대는 셋. 시험이 갈아 끼운다(jsdom에는 캔버스가 없다). */
export interface ExportDeps {
  /** 화면의 DOM 하나를 PNG로 찍는다. */
  capture: (node: HTMLElement) => Promise<Shot>;
  /** 화면설계서의 화면 하나를 그려 찍는다. 못 찍으면 null. */
  captureScreen: (projectId: string, screenId: string) => Promise<Shot | null>;
  /** 장표를 PPTX 파일로 묶는다. */
  makePptx: (deck: Deck) => Promise<Blob>;
  /** 브라우저 내려받기로 넘긴다. 저장소에 쓰지 않는다. */
  save: (data: Blob | string, filename: string) => void;
}

/* ---------------------------------------------------------------- 장표 */

export interface DeckArea {
  id: string;
  title: string;
  blockId: string;
  /** 블록을 찾아 그렸는가. 아니면 줄에 '그리지 못한 영역'이 선다. */
  drawn: boolean;
  description: string[];
  exceptions: string[];
}

export interface DeckSlide {
  screenId: string;
  title: string;
  areas: DeckArea[];
  shot: Shot | null;
}

export interface Deck {
  projectId: string;
  slides: DeckSlide[];
}

/** 내보낼 화면. `ia.json`의 차례를 따르되 **파일이 있는 화면만**이다. 그 밖의 파일은 뒤에 붙인다. */
export function storyboardScreens(projectId: string): string[] {
  const files = screenFileIds(projectId);
  const inIa = screenIds(projectId).filter((id) => files.includes(id));
  return [...inIa, ...files.filter((id) => !inIa.includes(id))];
}

/** 장표의 뼈대. 그림을 빼면 화면 파일에서 읽은 것뿐이다. */
export function buildDeck(projectId: string): Deck {
  const slides = storyboardScreens(projectId).flatMap((id) => {
    const s = screen(projectId, id);
    if (!s) return [];
    return [
      {
        screenId: id,
        title: `${s.id} ${s.title}`,
        areas: s.areas.map(toDeckArea),
        shot: null,
      },
    ];
  });
  return { projectId, slides };
}

function toDeckArea(a: Area): DeckArea {
  return {
    id: a.id,
    title: a.title,
    blockId: a.block?.id ?? "",
    drawn: Boolean(a.block?.id && lookup(a.block.id)),
    description: a.description ?? [],
    exceptions: a.exceptions ?? [],
  };
}

/** 장표 한 장의 영역 줄. 그리지 못한 영역은 그 자리를 비우지 않고 글로 적는다. */
export function areaLine(a: DeckArea): string {
  const head = `${a.id} ${a.title} · ${a.blockId}`;
  return a.drawn ? head : `${head} — ${UNDRAWN_AREA}`;
}

/* ---------------------------------------------------------------- 돌리기 */

let deps: ExportDeps | null = null;

/** 시험만 쓴다. 바깥에 기대는 셋을 갈아 끼운다. null이면 되돌린다. */
export function __setExportDepsForTest(next: Partial<ExportDeps> | null): void {
  deps = next ? { ...defaultDeps(), ...next } : null;
}

function use(): ExportDeps {
  return deps ?? defaultDeps();
}

/** 유저 플로우 다이어그램을 PNG로 내려받는다. 다이어그램이 없으면 '내보낼 것 없음'. */
export async function exportFlowPng(projectId: string, scopeLabel: string): Promise<ExportResult> {
  const node = document.querySelector<HTMLElement>('[data-area-id="SCR-004-A03"]');
  // 다이어그램 자리가 없거나 숨었으면 내보낼 것이 없다. 빈 그림을 만들어 내지 않는다.
  if (!node || node.hidden) return EXPORT_STATE.empty;
  try {
    // 다이어그램은 가로로 길어 제 안에서 스크롤된다. 스크롤되는 자리를 찍어야 잘리지 않고
    // 보이던 범위 전부가 담긴다(POL-013). 없으면 영역 자리를 그대로 찍는다.
    const scroller =
      [...node.querySelectorAll<HTMLElement>("*")].find(
        (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
      ) ?? node;
    const shot = await use().capture(scroller);
    const safe = scopeLabel.replace(/[\\/:*?"<>|\s]+/g, "-");
    use().save(shot.dataUrl, `${projectId}-user-flow-${safe}.png`);
    return EXPORT_STATE.done;
  } catch {
    return EXPORT_STATE.failed;
  }
}

/** 화면설계서를 PPTX로 내려받는다. 화면 한 장이 장표 한 장이다(REQ-012, WF-022). */
export async function exportStoryboardPptx(projectId: string): Promise<ExportResult> {
  const deck = buildDeck(projectId);
  if (deck.slides.length === 0) return EXPORT_STATE.empty;
  try {
    const d = use();
    for (const slide of deck.slides) {
      // 한 장을 못 찍어도 나머지는 그대로 담는다. 그 장에는 그림 대신 글이 선다.
      slide.shot = await d.captureScreen(projectId, slide.screenId).catch(() => null);
    }
    const blob = await d.makePptx(deck);
    d.save(blob, `${projectId}-storyboard.pptx`);
    return EXPORT_STATE.done;
  } catch {
    return EXPORT_STATE.failed;
  }
}

/* ---------------------------------------------------------------- 기본 구현 */

function defaultDeps(): ExportDeps {
  return { capture, captureScreen, makePptx: packDeck, save };
}

async function capture(node: HTMLElement): Promise<Shot> {
  const { toPng } = await import("html-to-image");
  // 가로로 긴 다이어그램도 잘리지 않게 내용의 크기 그대로 찍는다. 글꼴을 바깥에서
  // 가져오지 않는다(skipFonts) — 뷰어는 웹 글꼴을 쓰지 않고 시스템 글꼴뿐이다.
  const width = Math.max(node.scrollWidth, node.clientWidth, 1);
  const height = Math.max(node.scrollHeight, node.clientHeight, 1);
  const dataUrl = await toPng(node, {
    width,
    height,
    backgroundColor: "white",
    skipFonts: true,
    // 찍는 것은 복제본이다. 화면 밖에 세워 둔 자리(captureScreen)도 제자리로 돌려 찍는다.
    style: { overflow: "visible", position: "static", left: "0", top: "0", margin: "0" },
  });
  return { dataUrl, width, height };
}

/** 화면 하나를 SCR-005-A03과 같은 와이어프레임으로 화면 밖에 그려 찍고 걷는다. */
async function captureScreen(projectId: string, screenId: string): Promise<Shot | null> {
  const s = screen(projectId, screenId);
  if (!s) return null;
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  Object.assign(host.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    width: "1280px",
    background: "white",
  });
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => {
      root.render(createElement(Wireframe, { areas: s.areas, previewState: s.state ?? {} }));
    });
    return await capture(host);
  } finally {
    root.unmount();
    host.remove();
  }
}

/* 장표의 자. 16:9 넓은 판(13.33 × 7.5in). 왼쪽에 그려진 화면, 오른쪽에 영역 줄. */
const W = 13.33;
const PAD = 0.4;
const SHOT_BOX = { x: PAD, y: 1.0, w: 7.6, h: 6.1 };
const LIST_BOX = { x: 8.3, y: 1.0, w: W - 8.3 - PAD, h: 6.1 };

/** 장표를 PPTX 파일 하나로 묶는다. 메모리에서만 묶고 어디에도 쓰지 않는다. */
export async function packDeck(deck: Deck): Promise<Blob> {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = `${deck.projectId} 화면설계서`;

  for (const s of deck.slides) {
    const slide = pptx.addSlide();
    slide.addText(s.title, { x: PAD, y: 0.3, w: W - PAD * 2, h: 0.5, fontSize: 20, bold: true });

    if (s.shot) {
      // 그림의 가로세로 비를 지켜 상자 안에 맞춘다. 늘이거나 자르지 않는다.
      const r = Math.min(SHOT_BOX.w / s.shot.width, SHOT_BOX.h / s.shot.height);
      slide.addImage({
        data: s.shot.dataUrl.replace(/^data:/, ""),
        x: SHOT_BOX.x,
        y: SHOT_BOX.y,
        w: s.shot.width * r,
        h: s.shot.height * r,
      });
    } else {
      slide.addText("화면을 그림으로 담지 못했습니다", {
        ...SHOT_BOX,
        fontSize: 12,
        align: "center",
        valign: "middle",
      });
    }

    // 영역별 디스크립션을 같이 담는다(REQ-012). 그리지 못한 영역은 글로 남는다.
    const lines = s.areas.flatMap((a) => [
      { text: areaLine(a), options: { bold: true, fontSize: 9, breakLine: true } },
      ...a.description.map((d) => ({
        text: `· ${d}`,
        options: { fontSize: 7, breakLine: true },
      })),
    ]);
    slide.addText(lines, { ...LIST_BOX, valign: "top", fit: "shrink" });

    // 장표에 다 담기지 않는 예외까지 발표자 노트에 화면 파일 그대로 남긴다.
    slide.addNotes(
      s.areas
        .map((a) =>
          [areaLine(a), ...a.description.map((d) => `· ${d}`), ...a.exceptions.map((e) => `! ${e}`)].join(
            "\n",
          ),
        )
        .join("\n\n"),
    );
  }

  return (await pptx.write({ outputType: "blob" })) as Blob;
}

/** 브라우저 내려받기. 화면에 잠깐 링크를 두고 눌러 주는 것이 전부다. 저장소에 쓰지 않는다. */
function save(data: Blob | string, filename: string): void {
  const url = typeof data === "string" ? data : URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (typeof data !== "string") setTimeout(() => URL.revokeObjectURL(url), 0);
}
