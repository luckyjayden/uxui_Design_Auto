import styles from "./BoundaryTag.module.css";

/* Base/BoundaryTag — Figma node 18:1050
 *
 * 묶음의 테두리를 넘는 이동에 붙는 꼬리표다. 변형 둘.
 *   Direction=Out 18:1042  '→ WU-002 · UF-012 다른 묶음으로 나간다'
 *   Direction=In  18:1046  '← WU-002 · UF-012 다른 묶음에서 들어온다'
 *
 * 블록이 아니라 블록이 쓰는 화면 요소라 base/에 둔다.
 *
 * **보이기만 하고 누를 수 없다.** SCR-008 9절의 표가 "선은 누르는 자리가
 * 아닙니다"라고 적었고 이 꼬리표는 선에 붙는 것이다. 그래서 버튼이 아니라
 * span이다.
 *
 * **글을 지어내지 않는다.** 방향마다 보일 말은 시안에 적힌 그대로이고
 * 아래 두 상수가 전부다. ID 둘(`unitId`·`refId`)은 받은 것을 그대로 잇는다.
 *
 * ---
 *
 * **이 꼬리표를 어느 영역이 쥐는지는 사람이 정할 일이다.**
 * 시안의 글이 '묶음 · UF-012'라 작업 단위와 **플로우 단계**를 짝지어 가리키는데,
 * SCR-008-A03의 props 여섯에도 디스크립션에도 꼬리표 이야기가 없다. 반대로
 * 플로우 미리보기(SCR-004)의 범위 가르기(`flow_scope_rule`)에는 '다른 묶음으로
 * 나간다'가 그대로 있다. 그래서 BRQ-0017은 이것을 **기본으로 그리지 않고**
 * `showBoundaryTags`가 켜져야 그린다. viewer/README.md에 적고 넘긴다(POL-026).
 */

/** Direction=Out 18:1042. 시안의 글자 그대로다. */
const OUT_LABEL = "다른 묶음으로 나간다";
/** Direction=In 18:1046. 시안의 글자 그대로다. */
const IN_LABEL = "다른 묶음에서 들어온다";

export type BoundaryDirection = "out" | "in";

export function BoundaryTag({
  unitId,
  refId = null,
  direction = "out",
}: {
  /** 테두리를 가진 작업 단위 묶음의 ID. */
  unitId: string;
  /** 짝이 되는 항목의 ID. 없으면 묶음 ID만 보인다. */
  refId?: string | null;
  /** 나가는 쪽인지 들어오는 쪽인지. */
  direction?: BoundaryDirection;
}) {
  const out = direction === "out";
  const ids = [unitId, refId].filter((x): x is string => !!x).join(" · ");

  return (
    <span
      className={styles.tag}
      data-boundary-tag={unitId}
      data-boundary-direction={direction}
    >
      {/* 시안의 화살표는 10 × 8의 가는 선이다. 글자색을 따라간다. */}
      <svg
        className={styles.arrow}
        width="10"
        height="10"
        viewBox="0 0 10 10"
        aria-hidden="true"
      >
        <path
          d={out ? "M0 5 H9 M5.5 1.5 L9 5 L5.5 8.5" : "M10 5 H1 M4.5 1.5 L1 5 L4.5 8.5"}
        />
      </svg>
      <span className={styles.ids}>{ids}</span>
      <span className={styles.label}>{out ? OUT_LABEL : IN_LABEL}</span>
    </span>
  );
}
