import { MetricItem, hasReason, type Metric } from "../../base/MetricItem/MetricItem";
import styles from "./MetricSummary.module.css";
import { ReadError, type ReadErrorKind } from "../../base/ReadError/ReadError";

/* BRQ-0002 요약 수치 — 0.2.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 6:587 (Block/MetricSummary)
 * 쓰는 곳   SCR-002-A03 진행 · SCR-006-A02 검증 · SCR-007-A02 변경 · SCR-008-A02 구조 요약
 *
 * **저장소에서 센 값만 보인다.** 비율도 예상 완료일도 만들지 않는다.
 * 값이 없는 칸은 만들어 채우지 않고 건너뛴다(Figma 컴포넌트 설명).
 *
 * 0.2.0 (2026-12-04) — 칸마다 `missing`(→ '수치 없음')과 `errorKind`·`errorPath`
 * (→ 그 칸에만 읽기 실패 글)를 받는다. 블록 전체의 읽기 실패는 블록의
 * `errorKind`·`errorPath`가 받는다. 넷 다 설계 props에 없는 제안이다. */

export interface MetricSummaryProps {
  metrics?: Metric[];
  /** 한 줄에 몇 칸을 둘지. 화면 파일은 3을 넘긴다. */
  columns?: number;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  emptyMessage?: string;
  /**
   * 읽기 실패의 종류. **설계 props에 없는 prop이다(제안, 2026-12-04 결정).**
   * 'missing'이면 '읽지 못했습니다'와 경로, 'broken'이면 '읽을 수 없습니다'를
   * 블록의 자리에 한 줄로 보이고 나머지는 그리지 않는다(Base/ReadError).
   */
  errorKind?: ReadErrorKind | null;
  /** 읽지 못했거나 깨진 파일의 저장소 경로(제안). 렌더러가 넘긴다. */
  errorPath?: string | null;
}

export function MetricSummary({
  metrics = [],
  columns = 3,
  selectedId = null,
  onSelect,
  emptyMessage = "셀 수 있는 것이 없습니다",
  errorKind = null,
  errorPath = null,
}: MetricSummaryProps) {
  // 읽기 실패면 블록의 자리에 그 한 줄만 둔다(Base/ReadError). 값은 렌더러가 세운다.
  if (errorKind || errorPath) return <ReadError errorKind={errorKind} errorPath={errorPath} />;

  // 값이 없는 칸은 지어내지 않는다. 다만 '수치 없음'·읽기 실패처럼 까닭이 선 칸은
  // 그 자리에 까닭을 보이고 다른 수치는 그대로 둔다(SCR-006-A02, SCR-008-A02 예외).
  const shown = metrics.filter((m) => (m.value !== null && m.value !== undefined) || hasReason(m));

  if (shown.length === 0) {
    return <div className={styles.row}><p className={styles.empty}>{emptyMessage}</p></div>;
  }

  return (
    <div
      className={styles.row}
      style={{ gridTemplateColumns: `repeat(${Math.max(1, columns)}, minmax(0, 1fr))` }}
    >
      {shown.map((m, i) => (
        <MetricItem
          key={m.id ?? m.label ?? i}
          metric={m}
          selected={(m.id ?? m.label) === selectedId}
          onSelect={onSelect ? () => onSelect(m.id ?? m.label) : undefined}
        />
      ))}
    </div>
  );
}
