import { Badge, toneOf } from "../Badge/Badge";
import { IdTag } from "../IdTag/IdTag";
import styles from "./ItemRow.module.css";

/* Base/ItemRow — Figma node 8:717
 *
 * 평면 목록의 한 줄이다. ID 배지 + 제목 + 본문 + 배지 + 메타.
 *
 * **순서는 파일에 적힌 그대로 두고 뷰어가 다시 정렬하지 않는다**(POL-009). */

export interface Item {
  id: string;
  title?: string;
  description?: string;
  /** `ai` · `human` · 그 밖. 그 밖이면 표시하지 않는다. */
  origin?: string | null;
  /** 통과·실패 둘뿐이다(POL-018). */
  verdict?: string | null;
  /** 실패 건수 같은 곁수치. */
  meta?: string;
}

/** 판정 자리의 글. SCR-006-A03 예외 그대로다(2026-12-04).
 *  none     validation.json에 그 규칙의 줄이 없다 → '판정 없음', 누를 수 없다
 *  unknown  '통과'도 '실패'도 아닌 값이 적혀 있다 → '알 수 없음' */
export const VERDICT_LABEL = { none: "판정 없음", unknown: "알 수 없음" } as const;
const VERDICTS = ["통과", "실패"];

/** 출처 값 → 배지 글. 그 밖의 값이면 표시하지 않는다(POL-009의 예외). */
const ORIGIN_LABEL: Record<string, string> = { ai: "AI 생성", human: "사람 수정" };

export function ItemRow({
  item,
  selected = false,
  onSelect,
  showOrigin = false,
  showVerdict = false,
}: {
  item: Item;
  selected?: boolean;
  onSelect?: () => void;
  showOrigin?: boolean;
  showVerdict?: boolean;
}) {
  const originLabel = item.origin ? ORIGIN_LABEL[item.origin] : undefined;
  // 판정을 보이는 목록에서 줄이 없는 규칙은 배지 자리에 '판정 없음'을 두고 누를 수 없다.
  const noVerdict = showVerdict && !item.verdict;
  const verdictLabel = !showVerdict
    ? null
    : !item.verdict
      ? VERDICT_LABEL.none
      : VERDICTS.includes(item.verdict)
        ? item.verdict
        : VERDICT_LABEL.unknown;

  const body = (
    <>
      <IdTag label={item.id} />
      <span className={styles.text}>
        {item.title && <span className={styles.title}>{item.title}</span>}
        {item.description && <span className={styles.description}>{item.description}</span>}
      </span>
      <span className={styles.side}>
        {showOrigin && originLabel && (
          <Badge label={originLabel} tone={item.origin === "ai" ? "info" : "neutral"} />
        )}
        {verdictLabel && (
          <Badge label={verdictLabel} tone={item.verdict && VERDICTS.includes(item.verdict) ? toneOf(item.verdict) : "unknown"} />
        )}
        {item.meta && <span className={styles.meta}>{item.meta}</span>}
      </span>
    </>
  );

  const cls = `${styles.row} ${selected ? styles.selected : ""}`;

  return onSelect && !noVerdict ? (
    <button type="button" className={cls} data-item-id={item.id} onClick={onSelect}>
      {body}
    </button>
  ) : (
    <div className={cls} data-item-id={item.id}>
      {body}
    </div>
  );
}
