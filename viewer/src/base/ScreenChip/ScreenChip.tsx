import { IdTag } from "../IdTag/IdTag";
import styles from "./ScreenChip.module.css";

/* Base/ScreenChip — Figma node 18:1066
 *
 * 작업 단위 묶음에 속한 화면 하나를 보이는 칩이다. 변형 둘.
 *   State=Default  18:1058  흰 바탕에 border/default 테두리
 *   State=Selected 18:1062  bg/selected 바탕에 border/strong 테두리
 *
 * 블록이 아니라 블록이 쓰는 화면 요소라 blocks/가 아니라 base/에 둔다.
 * 지금은 BRQ-0018 작업 단위 묶음 목록 하나가 쓴다.
 *
 * **화면을 옮기지 않는다.** 누르면 지도(SCR-008-A03)에서 그 화면 카드를 고른
 * 것과 같아질 뿐이고 새 이동이 생기지 않는다(SCR-008-A06 디스크립션 5번).
 * 그래서 링크가 아니라 버튼이고, 고른 것은 색만이 아니라 `aria-pressed`로도
 * 알린다(Base/Badge·Base/ScopeChip과 같은 뜻).
 *
 * ID는 Base/IdTag를 그대로 쓴다. `ia.json`의 `items`에 없는 화면이면
 * `broken`으로 끊긴 참조임을 보인다(POL-011). 칩이 스스로 가리지 않고
 * 받은 값을 그대로 보인다(POL-004).
 */

export function ScreenChip({
  screenId,
  title,
  selected = false,
  broken = false,
  onSelect,
}: {
  /** 화면 ID. IdTag에 그대로 보인다. */
  screenId: string;
  /** 화면 이름. 없으면 ID만 보인다 — 이름을 지어내지 않는다(POL-004). */
  title?: string;
  /** 지도에서 고른 화면인지. */
  selected?: boolean;
  /** 끊긴 참조. `ia.json`의 `items`에 그 화면이 없다. */
  broken?: boolean;
  onSelect?: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`${styles.chip} ${selected ? styles.selected : ""}`}
      data-screen-id={screenId}
      onClick={onSelect}
    >
      <IdTag label={screenId} broken={broken} />
      {title && <span className={styles.title}>{title}</span>}
    </button>
  );
}
