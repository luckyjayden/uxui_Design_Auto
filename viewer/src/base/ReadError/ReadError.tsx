import alertCircle from "../../assets/icons/alert-circle-18.svg";
import styles from "./ReadError.module.css";

/* Base/ReadError — 읽기 실패 한 줄
 *
 * 화면 파일 마흔두 곳의 예외 둘을 한 꼴로 받는다(구현 검증 보고서 8절 (1)).
 *
 *   파일을 읽지 못하면 그 자리에 '읽지 못했습니다'와 파일 경로를 보이고
 *   화면의 나머지는 그대로 보인다                         → errorKind "missing"
 *   JSON이 깨져 있으면 그 문서의 항목 목록 자리에만
 *   '읽을 수 없습니다'를 보인다                           → errorKind "broken"
 *
 * 2026-12-04 사람이 정했다 — 읽기 실패를 화면에 글로 보인다. 이름은 BRQ-0020
 * ScopePicker가 먼저 세운 `errorKind`·`errorPath`를 그대로 따른다. 블록마다 이 두
 * prop을 받아, 값이 서면 **블록의 자리에 이 줄만** 그린다. 실패를 알아내 값을 세우는
 * 일은 렌더러(08 load.ts·router.tsx)가 한다. 블록은 경로를 지어내지 않는다(POL-004). */

export type ReadErrorKind = "missing" | "broken";

export const READ_ERROR_LABEL: Record<ReadErrorKind, string> = {
  missing: "읽지 못했습니다",
  broken: "읽을 수 없습니다",
};

export interface ReadErrorProps {
  /** missing — 파일을 읽지 못했다. broken — 읽었는데 JSON이 깨져 있다. */
  errorKind?: ReadErrorKind | null;
  /** 읽지 못했거나 깨진 파일의 저장소 경로. */
  errorPath?: string | null;
}

/** 블록이 자기 자리를 이 줄로 바꿔야 하는가. 경로만 와도 '읽지 못했습니다'로 본다. */
export function hasReadError(p: ReadErrorProps): boolean {
  return Boolean(p.errorKind || p.errorPath);
}

export function ReadError({ errorKind, errorPath }: ReadErrorProps) {
  const kind: ReadErrorKind = errorKind === "broken" ? "broken" : "missing";
  return (
    <div className={styles.line} data-read-error={kind}>
      <img src={alertCircle} alt="" width={18} height={18} />
      <span className={styles.label}>{READ_ERROR_LABEL[kind]}</span>
      {errorPath && <code className={styles.path}>{errorPath}</code>}
    </div>
  );
}
