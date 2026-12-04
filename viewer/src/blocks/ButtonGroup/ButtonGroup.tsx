import externalLinkButton from "../../assets/icons/external-link-button.svg";
import externalLinkInverse from "../../assets/icons/external-link-inverse.svg";
import styles from "./ButtonGroup.module.css";

/* BLK-0003 버튼 그룹 — core 2.1.1
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 1:293 (Block/ButtonGroup)
 * 쓰는 곳   SCR-001-A04 · SCR-003-A06 · SCR-004-A05 · SCR-005-A07 · SCR-007-A07 · SCR-008-A08
 * 버전 범위 ^2
 * props    primaryAction · secondaryAction · disabled            (화면 파일이 쓰는 셋)
 *          primaryHref · secondaryHref · disabledMessage         (제안 — 바깥 링크)
 *          onPrimaryAction · onSecondaryAction · loading         (제안 — 동작 단추)
 *
 * 단추 하나는 **둘 중 하나**로 선다.
 *
 *   on*Action이 있으면  → 동작 단추(<button>). 누르면 그 콜백을 부른다.
 *                          SCR-004-A05 'PNG 내보내기' · SCR-005-A07 'PPTX 내보내기'의 자리다.
 *                          블록은 콜백을 부르기만 한다. 파일을 만들고 exportState를 바꾸는
 *                          일은 렌더러(08)가 한다. 저장소에는 아무것도 쓰지 않는다(POL-034).
 *   *Href가 있으면       → 바깥으로 나가는 링크(<a>). 새 탭에서 연다(POL-001).
 *   둘 다 없으면         → 누를 곳이 없다. 비활성으로 두고 까닭을 적는다.
 *
 * 레지스트리 spec(2.1.1)의 interactions가 두 단추 모두 '탭 → 동작 실행'이고 variants의
 * 상태에 '로딩'이 있다. 콜백과 loading은 그 둘을 코드로 받는 자리일 뿐 슬롯을 더하지
 * 않으므로 버전을 올리지 않는다. 레지스트리 code.props에는 아직 이름이 없다(제안).
 *
 * 까닭 문구는 Figma 설명이 셋으로 갈랐다 — '연결할 곳이 없습니다',
 * '아직 만들어지지 않았습니다', 'PR이 아직 열리지 않았습니다'. 기본은 첫째다. */

export interface ButtonGroupProps {
  /** 주 행동의 글. */
  primaryAction?: string;
  /** 보조 행동의 글. 없으면 주 행동 하나만 둔다(layout=Single). */
  secondaryAction?: string;
  /** 참이면 둘 다 비활성이고 아래에 까닭을 적는다. */
  disabled?: boolean;
  /** 주 행동이 나가는 주소. onPrimaryAction이 있으면 쓰지 않는다. */
  primaryHref?: string;
  /** 보조 행동이 나가는 주소. 없으면 primaryHref를 쓴다. */
  secondaryHref?: string;
  /** 비활성일 때 아래에 적을 까닭. */
  disabledMessage?: string;
  /** 주 단추를 누르면 부른다. 있으면 주 단추가 링크가 아니라 동작 단추가 된다. */
  onPrimaryAction?: () => void;
  /** 보조 단추를 누르면 부른다. 있으면 보조 단추가 동작 단추가 된다. */
  onSecondaryAction?: () => void;
  /** 참이면 동작 단추가 '로딩' 상태다. 누를 수 없고 aria-busy가 선다. 까닭은 적지 않는다. */
  loading?: boolean;
}

type Kind = "primary" | "secondary";

interface Slot {
  kind: Kind;
  label: string;
  href?: string;
  onAction?: () => void;
}

export function ButtonGroup({
  primaryAction,
  secondaryAction,
  disabled = false,
  primaryHref,
  secondaryHref,
  disabledMessage = "연결할 곳이 없습니다",
  onPrimaryAction,
  onSecondaryAction,
  loading = false,
}: ButtonGroupProps) {
  const slots: Slot[] = [];
  if (primaryAction) {
    slots.push({ kind: "primary", label: primaryAction, href: primaryHref, onAction: onPrimaryAction });
  }
  if (secondaryAction) {
    slots.push({
      kind: "secondary",
      label: secondaryAction,
      href: secondaryHref ?? primaryHref,
      onAction: onSecondaryAction,
    });
  }

  // 누를 곳이 없는 단추가 하나라도 있거나 disabled면 까닭을 적는다.
  const nowhere = (s: Slot) => !s.onAction && !s.href;
  const showReason = disabled || slots.some(nowhere);

  const render = (s: Slot) => {
    const cls = `${styles.button} ${styles[s.kind]}`;
    const icon = s.kind === "primary" ? externalLinkInverse : externalLinkButton;

    if (disabled || nowhere(s)) {
      return (
        <span key={s.kind} className={`${cls} ${styles.off}`} aria-disabled="true">
          {s.label}
          {!s.onAction && <img src={externalLinkButton} alt="" width={16} height={16} />}
        </span>
      );
    }

    if (s.onAction) {
      const onAction = s.onAction;
      return (
        <button
          key={s.kind}
          type="button"
          className={`${cls} ${loading ? styles.busy : ""}`}
          disabled={loading}
          aria-busy={loading || undefined}
          onClick={() => onAction()}
        >
          {s.label}
        </button>
      );
    }

    return (
      <a key={s.kind} className={cls} href={s.href} target="_blank" rel="noreferrer noopener">
        {s.label}
        <img src={icon} alt="" width={16} height={16} />
      </a>
    );
  };

  return (
    <div className={styles.group}>
      <div className={styles.buttons}>{slots.map(render)}</div>
      {showReason && <p className={styles.reason}>{disabledMessage}</p>}
    </div>
  );
}
