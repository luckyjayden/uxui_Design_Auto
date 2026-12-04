import { SectionHeader } from "../../base/SectionHeader/SectionHeader";
import styles from "./AreaDetailPanel.module.css";
import { ReadError, type ReadErrorKind } from "../../base/ReadError/ReadError";

/* BRQ-0012 영역 디스크립션·예외 패널 — 0.2.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 5:358 (Block/AreaDetailPanel)
 * 쓰는 곳   SCR-005-A04
 *
 * 고른 영역의 디스크립션과 예외를 머리와 함께 늘어놓는다. 줄은 글머리다.
 *
 * props 셋이 **자리로 짝지어진다.** `sections[i]`의 머리가 `sectionLabels[i]`이고
 * 비었을 때 보일 말이 `emptyMessages[i]`다. 화면설계서 11절이 넘긴 '글자 그대로의
 * 배열'이 이 자리다.
 *
 * 0.2.0 (2026-12-04) — errorKind·errorPath(읽기 실패)와 lostMessage(고른 영역이
 * 사라짐)를 받는다. 셋 다 설계 props에 없는 제안이다.
 *
 * SCR-005-A04의 예외 "정책이 걸리지 않은 영역에는 '걸린 정책이 없습니다'"는 이
 * 패널이 정책을 보이지 않아 여기서 세울 수 없다. 정책은 A05(RefList)의 정책 묶음이고
 * 그 묶음의 emptyMessage로 선다(base/notices.ts NO_POLICY). */

export interface AreaDetailPanelProps {
  /** 묶음마다의 줄 목록. */
  sections?: (string[] | null | undefined)[];
  /** 묶음 머리. `sections`와 자리로 짝짓는다. */
  sectionLabels?: string[];
  /** 묶음이 비었을 때 보일 말. `sections`와 자리로 짝짓는다. */
  emptyMessages?: string[];
  /**
   * 고른 영역이 다시 읽은 화면 파일에서 사라졌을 때 묶음 대신 보일 글(0.2.0, 제안).
   * SCR-005-A04는 '고른 영역이 없습니다'(base/notices.ts).
   */
  lostMessage?: string | null;
  /**
   * 읽기 실패의 종류. **설계 props에 없는 prop이다(제안, 2026-12-04 결정).**
   * 'missing'이면 '읽지 못했습니다'와 경로, 'broken'이면 '읽을 수 없습니다'를
   * 블록의 자리에 한 줄로 보이고 나머지는 그리지 않는다(Base/ReadError).
   */
  errorKind?: ReadErrorKind | null;
  /** 읽지 못했거나 깨진 파일의 저장소 경로(제안). 렌더러가 넘긴다. */
  errorPath?: string | null;
}

export function AreaDetailPanel({
  sections = [],
  sectionLabels = [],
  emptyMessages = [],
  lostMessage = null,
  errorKind = null,
  errorPath = null,
}: AreaDetailPanelProps) {
  // 읽기 실패면 블록의 자리에 그 한 줄만 둔다(Base/ReadError). 값은 렌더러가 세운다.
  if (errorKind || errorPath) return <ReadError errorKind={errorKind} errorPath={errorPath} />;

  if (lostMessage) {
    return (
      <div className={styles.panel}>
        <p className={styles.empty}>{lostMessage}</p>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      {sections.map((lines, i) => {
        const items = lines ?? [];
        return (
          <section key={sectionLabels[i] ?? i} className={styles.section}>
            <SectionHeader label={sectionLabels[i] ?? `묶음 ${i + 1}`} count={items.length} />
            <div className={styles.items}>
              {items.length === 0 ? (
                <p className={styles.empty}>{emptyMessages[i] ?? "적힌 것이 없습니다"}</p>
              ) : (
                items.map((text, j) => (
                  <p key={j} className={styles.bullet}>
                    <span className={styles.dot} aria-hidden="true">
                      ·
                    </span>
                    <span className={styles.text}>{text}</span>
                  </p>
                ))
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
