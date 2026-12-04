import chevronRight from "../../assets/icons/chevron-right-16.svg";
import externalLink from "../../assets/icons/external-link.svg";
import fileText from "../../assets/icons/file-text-14.svg";
import { Badge, toneOf } from "../../base/Badge/Badge";
import styles from "./SummaryCard.module.css";
import { ReadError, type ReadErrorKind } from "../../base/ReadError/ReadError";

/* BRQ-0004 고른 단계 요약 카드 — 0.2.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 7:681 (Block/SummaryCard)
 * 쓰는 곳   SCR-002-A05 단계 · SCR-006-A04 검증 규칙 · SCR-008-A04 고른 화면
 *
 * 문서 이름·상태·마지막 변경·만든 파일을 한 카드에 담고, 바깥으로 나가는 길을 둔다.
 *
 * **카드 안에 승인·실행 버튼을 두지 않는다**(POL-002, FSD 7절). 고치는 자리는
 * GitHub, 실행·수정 요청은 세션이다. */

export interface SummaryLink {
  label: string;
  href?: string;
  /** 참이면 뷰어 안에서 옮기는 길이다. 바깥으로 나가지 않는다. */
  internal?: boolean;
  onClick?: () => void;
  /**
   * 이 링크를 세우지 못한 까닭(0.2.0, 제안). 없으면 '연결할 곳이 없습니다'.
   * 렌더러가 '아직 만들어지지 않았습니다'·'PR이 아직 열리지 않았습니다'·
   * '넘길 담당이 적혀 있지 않습니다'(SCR-006-A04, owner_agent가 비었을 때)를 넘긴다.
   * 주소(바깥) 또는 onClick(안쪽)이 없을 때만 보인다.
   */
  disabledMessage?: string;
}

export interface Summary {
  title?: string;
  /** 마지막 변경, PR 번호 같은 곁줄. */
  meta?: string[];
  /** 만든 파일의 경로. */
  files?: string[];
}

export interface SummaryCardProps {
  summary?: Summary | null;
  /** 문서 상태 또는 검증 판정(통과·실패). */
  status?: string | null;
  links?: SummaryLink[];
  emptyMessage?: string;
  /**
   * 고른 것이 다시 읽은 파일에서 사라졌을 때 카드 자리에 보일 글(0.2.0, 제안).
   * 서면 summary보다 앞선다. SCR-006-A04는 '고른 규칙이 없습니다'(base/notices.ts).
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

export function SummaryCard({
  summary,
  status,
  links = [],
  emptyMessage = "고른 것이 없습니다",
  lostMessage = null,
  errorKind = null,
  errorPath = null,
}: SummaryCardProps) {
  // 읽기 실패면 블록의 자리에 그 한 줄만 둔다(Base/ReadError). 값은 렌더러가 세운다.
  if (errorKind || errorPath) return <ReadError errorKind={errorKind} errorPath={errorPath} />;

  if (lostMessage) {
    return <div className={styles.card}><p className={styles.empty}>{lostMessage}</p></div>;
  }

  if (!summary || !summary.title) {
    return <div className={styles.card}><p className={styles.empty}>{emptyMessage}</p></div>;
  }

  // 화면 파일이 links에 엉뚱한 배열을 넘기는 자리가 있다(SCR-002-A05는
  // `stages`를 넘긴다). label이 없는 것은 링크가 아니므로 거른다.
  const usable = links.filter((l) => typeof l?.label === "string");
  const inner = usable.filter((l) => l.internal);
  const outer = usable.filter((l) => !l.internal);

  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <span className={styles.title}>{summary.title}</span>
        {status && <Badge label={status} tone={toneOf(status)} />}
      </div>

      {summary.meta && summary.meta.length > 0 && (
        <div className={styles.meta}>
          {summary.meta.map((m, i) => (
            <span key={i}>{m}</span>
          ))}
        </div>
      )}

      {summary.files && summary.files.length > 0 && (
        <div className={styles.files}>
          {summary.files.map((f) => (
            <span key={f} className={styles.file}>
              <img src={fileText} alt="" width={14} height={14} />
              <span className={styles.path}>{f}</span>
            </span>
          ))}
        </div>
      )}

      {usable.length > 0 && (
        <div className={styles.links}>
          {inner.map((l) =>
            l.onClick ? (
              <button key={l.label} type="button" className={styles.button} onClick={l.onClick}>
                {l.label}
                <img src={chevronRight} alt="" width={16} height={16} />
              </button>
            ) : (
              // 안쪽 길인데 갈 곳이 없다. 누를 수 없게 두고 까닭을 적는다.
              <span key={l.label} className={styles.linkOff} aria-disabled="true">
                <span className={styles.offLabel}>{l.label}</span>
                <span>{l.disabledMessage ?? "연결할 곳이 없습니다"}</span>
              </span>
            ),
          )}
          {outer.map((l) =>
            l.href ? (
              <a
                key={l.label}
                className={styles.link}
                href={l.href}
                target="_blank"
                rel="noreferrer noopener"
              >
                {l.label}
                <img src={externalLink} alt="" width={14} height={14} />
              </a>
            ) : (
              <span key={l.label} className={styles.linkOff} aria-disabled="true">
                <span className={styles.offLabel}>{l.label}</span>
                <span>{l.disabledMessage ?? "연결할 곳이 없습니다"}</span>
              </span>
            ),
          )}
        </div>
      )}
    </div>
  );
}
