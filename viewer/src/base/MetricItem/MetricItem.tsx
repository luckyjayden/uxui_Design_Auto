import { READ_ERROR_LABEL, type ReadErrorKind } from "../ReadError/ReadError";
import styles from "./MetricItem.module.css";

/* Base/MetricItem — Figma node 6:460
 *
 * 수치 하나. **저장소에서 센 값만 보인다.** 비율도 예상치도 만들지 않는다
 * (Figma 컴포넌트 설명). 값이 없으면 칸을 만들어 채우지 않는다.
 *
 * 값 대신 까닭을 세우는 두 경우만 칸을 둔다(2026-12-04, 제안).
 *   missing    셀 근거가 파일에 없다     → '수치 없음' (SCR-006-A02 예외)
 *   errorKind  그 파일을 읽지 못했다     → '읽지 못했습니다'·'읽을 수 없습니다'와 경로
 *              (SCR-008-A02 — 읽지 못해서 0인 것과 실제로 0인 것을 문구로 가른다) */

/** 셀 근거가 없는 칸에 보일 글. SCR-006-A02 예외 그대로다. */
export const METRIC_MISSING = "수치 없음";
export interface Metric {
  id?: string;
  label: string;
  /** 센 값. 없으면 이 칸을 그리지 않는다. */
  value?: number | string | null;
  sub?: string;
  /** 참이면 값 자리에 '수치 없음'을 보인다. 칸은 둔다. */
  missing?: boolean;
  /** 이 수치의 근거 파일을 읽지 못했다. 값 자리에 읽기 실패 글을 보인다. */
  errorKind?: ReadErrorKind | null;
  errorPath?: string | null;
}

/** 값이 없어도 칸을 둘 까닭이 있는가. */
export function hasReason(m: Metric): boolean {
  return Boolean(m.missing || m.errorKind || m.errorPath);
}

export function MetricItem({
  metric,
  selected = false,
  onSelect,
}: {
  metric: Metric;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const body = (
    <>
      <span className={styles.label}>{metric.label}</span>
      {metric.errorKind || metric.errorPath ? (
        <span className={styles.reason} data-metric-reason="read-error">
          {READ_ERROR_LABEL[metric.errorKind === "broken" ? "broken" : "missing"]}
          {metric.errorPath && <code className={styles.path}>{metric.errorPath}</code>}
        </span>
      ) : metric.missing ? (
        <span className={styles.reason} data-metric-reason="missing">{METRIC_MISSING}</span>
      ) : (
        <span className={styles.value}>{metric.value}</span>
      )}
      {metric.sub && <span className={styles.sub}>{metric.sub}</span>}
    </>
  );

  const cls = `${styles.item} ${selected ? styles.selected : ""}`;

  return onSelect ? (
    <button type="button" className={cls} onClick={onSelect} data-metric={metric.label}>
      {body}
    </button>
  ) : (
    <div className={cls} data-metric={metric.label}>
      {body}
    </div>
  );
}
