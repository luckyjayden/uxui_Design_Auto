import { Badge, toneOf } from "../../base/Badge/Badge";
import styles from "./TabContent.module.css";
import { ReadError, type ReadErrorKind } from "../../base/ReadError/ReadError";

/* BLK-0020 탭 콘텐츠 — standard 2.2.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 1:286 (Block/TabContent)
 * 레지스트리 reference/uxui-registry-mock/blocks/standard/ui/tab-content.json (2.1.0)
 * 쓰는 곳   SCR-003-A02 문서 고르개 · SCR-004-A02 플로우 고르개 · SCR-005-A02 화면 고르개
 * 버전 범위 ^2
 *
 * props 이름은 2026-11-27에 확정했다(D-3). 레지스트리가 `connected: false`라
 * 비어 있던 자리이며, 화면설계서가 제안한 것을 그대로 받았다.
 *
 *   tabs · activeTabId · onTabChange
 *
 * 2.2.0은 BRQ-0019가 더한 판이다. 탭 띠에 행동 하나를 다는 슬롯 '탭 액션'
 * (INSTANCE_SWAP)을 넓혔고 Minor라 화면이 적어 둔 `^2` 안에 들어온다.
 * 이름은 화면설계서가 제안한 것을 글자 그대로 받았다(POL-026).
 *
 *   탭 액션 → tabAction · onTabAction        (SCR-003-A02만 쓴다)
 *
 * - `tabAction`이 비어 있으면 탭 액션 자리를 두지 않는다.
 *   '지도를 두지 않은 문서에서는 구조로 보기를 보이지 않는다'(SCR-003-A02 예외).
 * - 글은 있는데 `onTabAction`이 없으면 누를 곳이 없는 것이다. 누를 수 없게 두고
 *   '아직 만들어지지 않았습니다'를 보인다. 빈 화면으로 보내지 않는다.
 *
 * 탭마다 상태 배지가 붙는다. 아직 만들어지지 않은 문서는 누를 수 없고
 * '비어 있음'을 보인다(Figma 컴포넌트 설명).
 *
 * 2.2.0 그대로 (2026-12-04, 구현 검증 IQ-05) — errorKind·errorPath를 받는다. 값이 서면 블록의
 * 자리에 '읽지 못했습니다'와 경로, 또는 '읽을 수 없습니다' 한 줄만 둔다(Base/ReadError).
 * 설계 props에 없는 제안이다. */

export interface Tab {
  id: string;
  /** 탭에 보일 이름. */
  label: string;
  /** 문서·단계 상태. 다섯 값 밖이면 '알 수 없음' 배지가 된다(POL-005). */
  state?: string | null;
  /** 아직 만들어지지 않아 누를 수 없는 탭. */
  disabled?: boolean;
}

/** 탭 액션을 누를 곳이 없을 때 보이는 까닭. SCR-003-A02의 예외 문구 그대로다. */
export const TAB_ACTION_UNAVAILABLE = "아직 만들어지지 않았습니다";

export interface TabContentProps {
  /** 탭 목록. */
  tabs?: Tab[];
  /** 지금 고른 탭. */
  activeTabId?: string | null;
  onTabChange?: (tabId: string) => void;
  /** 탭 띠 오른쪽에 붙는 행동의 글. 비어 있으면 자리를 두지 않는다. (BRQ-0019) */
  tabAction?: string | null;
  /** 탭 액션을 눌렀을 때. 없으면 누를 수 없게 두고 까닭을 보인다. (BRQ-0019) */
  onTabAction?: () => void;
  /** 탭이 하나도 없을 때 보일 말. */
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

export function TabContent({
  tabs = [],
  activeTabId = null,
  onTabChange,
  tabAction = null,
  onTabAction,
  emptyMessage = "볼 수 있는 것이 없습니다",
  errorKind = null,
  errorPath = null,
}: TabContentProps) {
  // 읽기 실패면 블록의 자리에 그 한 줄만 둔다(Base/ReadError). 값은 렌더러가 세운다.
  if (errorKind || errorPath) return <ReadError errorKind={errorKind} errorPath={errorPath} />;

  if (tabs.length === 0) {
    return <div className={styles.bar}><span className={styles.empty}>{emptyMessage}</span></div>;
  }

  return (
    <div className={styles.bar}>
      <div className={styles.tabs} role="tablist">
        {tabs.map((tab) => {
          const active = tab.id === activeTabId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={tab.disabled}
              className={`${styles.tab} ${active ? styles.active : ""}`}
              onClick={() => onTabChange?.(tab.id)}
            >
              <span className={styles.label}>{tab.label}</span>
              {tab.disabled ? (
                <Badge label="비어 있음" tone="neutral" />
              ) : (
                tab.state && <Badge label={tab.state} tone={toneOf(tab.state)} />
              )}
            </button>
          );
        })}
      </div>

      {tabAction && (
        <div className={styles.actionSlot}>
          <button
            type="button"
            className={styles.action}
            disabled={!onTabAction}
            onClick={() => onTabAction?.()}
          >
            {tabAction}
          </button>
          {!onTabAction && <span className={styles.reason}>{TAB_ACTION_UNAVAILABLE}</span>}
        </div>
      )}
    </div>
  );
}
