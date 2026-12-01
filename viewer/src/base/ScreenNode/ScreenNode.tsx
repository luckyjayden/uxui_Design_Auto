import { IdTag } from "../IdTag/IdTag";
import styles from "./ScreenNode.module.css";

/* Base/ScreenNode — Figma node 18:1041
 *
 * 지도 위의 화면 카드 하나다. 변형 셋.
 *   State=Default     18:1023  흰 바탕에 border/default 1px
 *   State=Selected    18:1029  흰 바탕에 border/strong 2px
 *   State=Highlighted 18:1035  status/info-subtle 바탕에 status/info 1px
 *
 * 블록이 아니라 블록이 쓰는 화면 요소라 blocks/가 아니라 base/에 둔다.
 * 지금은 BRQ-0017 화면 지도 하나가 쓴다.
 *
 * **카드를 눌러도 화면을 옮기지 않는다.** 그 화면을 고른 것으로 표시할 뿐이고
 * A04의 카드와 A05의 이동 목록이 그 화면의 것으로 바뀐다(SCR-008-A03 인터랙션
 * 1번). 그래서 링크가 아니라 버튼이고, 고른 것은 색만이 아니라 `aria-pressed`로도
 * 알린다(Base/ScreenChip·Base/ScopeChip과 같은 뜻).
 *
 * **고른 것이 묶음 강조보다 앞선다.** 시안 20:1095에서 SCR-003은 WU-002 묶음에
 * 들어 있으면서 Selected로 그려져 있다. 둘이 겹치면 Selected를 보인다.
 *
 * ID 배지는 Base/IdTag를 그대로 쓴다. SCR-008-A03 디스크립션 2번이 "ID 배지의
 * 모양은 SCR-003-A03에서 정한 것을 그대로 받아 쓴다"고 적었다.
 *
 * **카드가 메뉴·그룹을 지어내지 않는다.** `ia.json`의 `items`에서 읽혀 넘어온
 * 값을 그대로 보이고, 없으면 그 자리를 비운다(POL-004).
 *
 * 대상 화면이 `items`에 없는 이동이 이 화면에서 나가면 `broken`이 선다.
 * 그 이동은 화살표를 긋지 않고 출발 카드에 끊긴 표시만 붙는다(POL-011,
 * SCR-008-A03 예외 7번). **'끊긴 이동'이라는 네 글자는 시안에 없다** —
 * 표시가 필요한데 보일 글이 정해져 있지 않아 블록이 고른 말이고, 제목에는
 * 이미 쓰고 있는 '아직 만들어지지 않았거나 지워진 항목입니다'를 단다.
 * viewer/README.md에 적고 사람에게 넘긴다.
 */

/** 예외 7번의 끊긴 표시. 시안에 없는 글이라 사람이 보고 고칠 수 있게 여기 모은다. */
const BROKEN_MARK = "끊긴 이동";
/** 끊긴 참조의 까닭. SCR-003-A05가 쓰는 말과 같다. */
const BROKEN_REASON = "아직 만들어지지 않았거나 지워진 항목입니다";

export interface ScreenNodeData {
  /** 화면 ID. SCR-000 꼴이다. */
  id: string;
  /** 화면 이름. 없으면 ID만 보인다 — 이름을 지어내지 않는다(POL-004). */
  title?: string;
  /** `ia.json`의 `menu`. 없으면 비운다. */
  menu?: string | null;
  /** `ia.json`의 `group`. 없으면 비운다. */
  group?: string | null;
  /** 이 화면이 속한 작업 단위. 묶음 강조에 쓴다. */
  unitId?: string | null;
  /** 이 화면에서 나가는 이동 가운데 대상이 `items`에 없는 것이 있다(POL-011). */
  broken?: boolean;
}

export function ScreenNode({
  node,
  selected = false,
  highlighted = false,
  onSelect,
}: {
  node: ScreenNodeData;
  /** 지도에서 고른 화면인지. 묶음 강조보다 앞선다. */
  selected?: boolean;
  /** 고른 작업 단위 묶음에 속한 화면인지. */
  highlighted?: boolean;
  onSelect?: () => void;
}) {
  // 메뉴와 그룹을 가운뎃점으로 잇는다. 없는 쪽은 빼고 둘 다 없으면 줄이 빈다.
  const meta = [node.menu, node.group].filter((x): x is string => !!x).join(" · ");
  const state = selected ? styles.selected : highlighted ? styles.highlighted : "";

  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`${styles.node} ${state}`}
      data-screen-node={node.id}
      data-node-state={selected ? "selected" : highlighted ? "highlighted" : "default"}
      onClick={onSelect}
    >
      <span className={styles.head}>
        <IdTag label={node.id} />
      </span>
      <span className={styles.title}>{node.title ?? ""}</span>
      <span className={styles.meta}>
        {meta}
        {/* 예외 7번. 화살표를 긋지 않은 이동이 있다는 표시만 붙인다. */}
        {node.broken && (
          <span className={styles.broken} title={BROKEN_REASON}>
            {BROKEN_MARK}
          </span>
        )}
      </span>
    </button>
  );
}
