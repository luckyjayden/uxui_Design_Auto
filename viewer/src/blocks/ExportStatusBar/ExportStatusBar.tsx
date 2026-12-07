import alertCircle from "../../assets/icons/alert-circle-18.svg";
import check from "../../assets/icons/check-18.svg";
import download from "../../assets/icons/download-18.svg";
import refresh18 from "../../assets/icons/refresh-18.svg";
import refresh16 from "../../assets/icons/refresh-16.svg";
import styles from "./ExportStatusBar.module.css";

/* BRQ-0010 내보내기 상태 줄 — 0.2.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 4:408 (Block/ExportStatusBar)
 * 쓰는 곳   SCR-004-A07 유저 플로우 PNG · SCR-005-A08 화면설계서 PPTX
 * 버전 범위 ^0
 * props    tone · status · message · retryLabel · onRetry (화면 파일이 쓰는 다섯 그대로)
 *
 * 알림 줄(BRQ-0005·0006)과 props가 달라 따로 둔다. 화면설계서 9절의 판단이다.
 *
 * 실패해도 **화면의 내용은 바뀌지 않는다.** 다시 시도만 둔다. 다시 시도를 누르면
 * onRetry('내보내는 중')을 부른다. 화면 파일이 `"onRetry": "exportState"`로 적었으므로
 * 렌더러가 그 콜백을 exportState를 바꾸는 함수로 넘기고, 바뀐 값을 보고 내보내기를
 * 다시 돌린다. 블록은 파일을 만들지 않고 저장소에 쓰지 않는다(POL-034).
 *
 * 0.2.0 — 워크 플로우가 판정한 결과 셋(WF-018·WF-023: '내려받음'·'내보내지 못함'·
 * '내보낼 것 없음')을 status로 받는다. '내보낼 것 없음'은 Figma의 네 상태에 없어
 * 대기의 모양을 빌린 다섯째 상태 empty로 둔다(제안). message는 실패일 때만 보이고,
 * 제목과 글자가 같으면 되풀이하지 않는다 — 화면 파일이 message에 '내보내지 못했습니다'를
 * 늘 적어 두므로 0.1.0은 '내보냈습니다' 아래에도 그 글을 보였다. */

export type ExportStatus = "idle" | "exporting" | "done" | "failed" | "empty";

/** 화면 파일·워크 플로우가 쓰는 한글 값과 블록의 다섯 상태를 잇는다. */
const ALIAS: Record<string, ExportStatus> = {
  "대기": "idle",
  "내보내는 중": "exporting",
  "완료": "done",
  "실패": "failed",
  // WF-018·WF-023이 판정한 결과 셋
  "내려받음": "done",
  "내보내지 못함": "failed",
  "내보낼 것 없음": "empty",
};

const KNOWN: ExportStatus[] = ["idle", "exporting", "done", "failed", "empty"];

const ICON: Record<ExportStatus, string> = {
  idle: download,
  exporting: refresh18,
  done: check,
  failed: alertCircle,
  empty: download,
};

const TITLE: Record<ExportStatus, string> = {
  idle: "아직 내보내지 않았습니다",
  exporting: "내보내는 중",
  done: "내보냈습니다",
  failed: "내보내지 못했습니다",
  empty: "내보낼 것이 없습니다",
};

export interface ExportStatusBarProps {
  /** 무엇을 내보내는지. 'PNG'·'PPTX' 같은 말이 온다. */
  tone?: string;
  /** 지금 상태. 다섯 값 또는 화면 파일·워크 플로우가 쓰는 한글 값. 모르는 값은 대기로 본다. */
  status?: ExportStatus | string | null;
  /** 실패일 때 제목 아래 적을 까닭. 제목과 같은 글이면 되풀이하지 않는다. */
  message?: string;
  /** 다시 시도 단추의 글. 실패일 때만 선다. */
  retryLabel?: string;
  /** 다시 시도를 누르면 '내보내는 중'을 넘겨 부른다. 렌더러가 exportState를 바꾸는 자리다. */
  onRetry?: (next: string) => void;
}

export function ExportStatusBar({
  tone,
  status,
  message,
  retryLabel = "다시 시도",
  onRetry,
}: ExportStatusBarProps) {
  const s: ExportStatus =
    (typeof status === "string" && (ALIAS[status] ?? (status as ExportStatus))) || "idle";
  const known: ExportStatus = KNOWN.includes(s) ? s : "idle";
  const title = TITLE[known];
  // 실패일 때만 까닭을 적는다. 그 밖에는 무엇을 내보내는지(tone)만 작게 적는다.
  const sub = known === "failed" ? (message && message !== title ? message : undefined) : tone;

  return (
    <div
      className={`${styles.bar} ${styles[known]}`}
      data-status={known}
      role="status"
      aria-live="polite"
      aria-busy={known === "exporting" || undefined}
    >
      <img className={styles.icon} src={ICON[known]} alt="" width={18} height={18} />
      <div className={styles.text}>
        <p className={styles.title}>{title}</p>
        {sub && <p className={styles.message}>{sub}</p>}
      </div>
      {known === "failed" && (
        <button type="button" className={styles.retry} onClick={() => onRetry?.("내보내는 중")}>
          {retryLabel}
          <img src={refresh16} alt="" width={16} height={16} />
        </button>
      )}
    </div>
  );
}
