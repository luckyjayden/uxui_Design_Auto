import styles from "./ScopeChip.module.css";

/* Base/ScopeChip — Figma node 18:1057
 *
 * 보는 범위 하나를 고르는 칩이다. 변형 둘.
 *   State=Default 18:1051  테두리만 두른 칩
 *   State=Active  18:1054  먹색으로 채운 칩
 *
 * 블록이 아니라 블록이 쓰는 화면 요소라 blocks/가 아니라 base/에 둔다.
 * 지금은 BRQ-0020 범위 고르개 하나가 쓴다.
 *
 * **수를 세지 않는다.** `count`는 `ia.json`의 `flow_scope.counts.nodes`에서
 * 읽어 넘어온 값이고 칩은 받은 것을 그대로 보인다(REQ-020). 값이 없으면
 * 자리를 비우고 0을 지어내지 않는다.
 *
 * 고른 것을 색으로만 알리지 않는다. `aria-checked`로도 알린다(Base/Badge와 같은 뜻).
 */

export function ScopeChip({
  label,
  count = null,
  showCount = false,
  active = false,
  onSelect,
}: {
  /** 칩에 보일 이름. 묶음 이름이거나 '전체'다. */
  label: string;
  /** 그 묶음의 노드 수. 없으면 보이지 않는다. */
  count?: number | null;
  /** 수를 함께 보일지. 고르개의 `showCounts`가 그대로 내려온다. */
  showCount?: boolean;
  /** 지금 고른 범위인지. */
  active?: boolean;
  onSelect?: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      className={`${styles.chip} ${active ? styles.active : ""}`}
      data-scope-label={label}
      onClick={onSelect}
    >
      <span className={styles.label}>{label}</span>
      {showCount && count !== null && count !== undefined && (
        <span className={styles.count}>{count}</span>
      )}
    </button>
  );
}
