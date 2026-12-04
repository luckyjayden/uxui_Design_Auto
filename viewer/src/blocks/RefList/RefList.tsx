import { RefRow, type Ref } from "../../base/RefRow/RefRow";
import { SectionHeader } from "../../base/SectionHeader/SectionHeader";
import styles from "./RefList.module.css";
import { ReadError, type ReadErrorKind } from "../../base/ReadError/ReadError";

/* BRQ-0008 항목 참조 패널 · BRQ-0013 블록 참조 목록 · BRQ-0015 고칠 곳 목록 — 0.2.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 4:361 (Block/RefList)
 *
 * **컴포넌트 하나가 등록 요청 셋을 덮는다.** 2026-11-27 D-4의 결정이다 —
 * 구현은 공유하되 BRQ 번호는 그대로 둔다. 화면 파일의 `block.id`와 설계
 * 근거 표는 한 줄도 바뀌지 않았다.
 *
 *   BRQ-0008  SCR-003-A04 · SCR-004-A04 · SCR-005-A05 · SCR-006-A05 · SCR-007-A04 · SCR-008-A05
 *             props  groups, onSelect, emptyMessage
 *   BRQ-0013  SCR-005-A06 · SCR-006-A06
 *             props  + showBlockStatus(배지), showVersionRange(메타 ^Major)
 *   BRQ-0015  SCR-007-A05
 *             props  groups, onOpenRepo, onOpenSession, showVerdict, emptyMessage
 *
 * 0.2.0 (2026-12-04, 구현 검증 IQ-05) — 셋이 함께 받는 것
 *   - errorKind·errorPath   읽기 실패면 블록의 자리에 한 줄만(Base/ReadError)
 *   - lostMessage           고른 것이 사라졌을 때 목록 대신 그 글(base/notices.ts)
 *   - 묶음의 emptyMessage   그 묶음만 비었을 때 머리 아래에 그 글. 없으면 묶음을 감춘다
 *                           (SCR-005-A05 '걸린 정책이 없습니다')
 *   - asideGroups           묶음 밖에 따로 세우는 묶음(SCR-007-A04 '알 수 없는 판정',
 *                           SCR-006-A06 '폐기된 블록'). 설계의 groups에 넣지 않는다
 *   - showVersionRange인데 meta가 없으면 '버전 범위 없음'(SCR-005-A06)
 * 모두 설계 props에 없는 제안이다.
 *
 * 끊긴 참조는 Broken으로 보이고 이동하지 않는다(POL-011). 뷰어는 이동할 곳을
 * 만들어 내지 않는다. 고칠 곳 목록의 두 묶음은 겹쳐도 합치지 않는다. */

export interface RefGroup {
  /** 묶음 머리에 보일 이름. */
  label?: string;
  items?: Ref[];
  /** 이 묶음만 비었을 때 보일 글. 없으면 빈 묶음은 감춘다. */
  emptyMessage?: string;
}

/** 따로 세우는 묶음의 이름. 화면 파일 exceptions 그대로다. 렌더러가 묶음 label로 쓴다. */
export const REF_GROUP_LABEL = {
  /** SCR-005-A06 · SCR-006-A06 — 라이브러리에도 등록 요청에도 없는 블록 */
  unknownBlock: "알 수 없는 블록",
  /** SCR-006-A06 — 폐기된 블록. '알 수 없는 블록'과 따로 둔다 */
  deprecatedBlock: "폐기된 블록",
  /** SCR-007-A04 — '수정 필요'도 '검토 필요'도 아닌 판정. 묶음 둘에 넣지 않는다 */
  unknownVerdict: "알 수 없는 판정",
} as const;

/** showVersionRange인데 줄에 버전 범위가 없을 때 메타 자리의 글(SCR-005-A06). */
export const VERSION_RANGE_NONE = "버전 범위 없음";

export interface RefListProps {
  /**
   * 묶음 여럿. 화면 파일은 state 키의 배열로 넘기고 렌더러가 값으로 푼다.
   * 값이 배열이면 이름 없는 묶음으로 본다.
   */
  groups?: (RefGroup | Ref[])[];
  onSelect?: (id: string) => void;
  selectedId?: string | null;
  emptyMessage?: string;
  /** BRQ-0013. 줄마다 상태 배지를 보인다. */
  showBlockStatus?: boolean;
  /** BRQ-0013. 줄마다 버전 범위를 보인다. */
  showVersionRange?: boolean;
  /** BRQ-0015. 줄마다 판정을 보인다. 배지와 같은 자리다. */
  showVerdict?: boolean;
  /** BRQ-0015. 줄마다 바깥 링크 둘을 단다. */
  onOpenRepo?: (id: string) => void;
  onOpenSession?: (id: string) => void;
  /**
   * 읽기 실패의 종류. **설계 props에 없는 prop이다(제안, 2026-12-04 결정).**
   * 'missing'이면 '읽지 못했습니다'와 경로, 'broken'이면 '읽을 수 없습니다'를
   * 블록의 자리에 한 줄로 보이고 나머지는 그리지 않는다(Base/ReadError).
   */
  errorKind?: ReadErrorKind | null;
  /** 읽지 못했거나 깨진 파일의 저장소 경로(제안). 렌더러가 넘긴다. */
  errorPath?: string | null;
  /** 고른 것이 다시 읽은 파일에서 사라졌을 때 목록 대신 보일 글(제안). */
  lostMessage?: string | null;
  /** 설계의 groups 뒤에 따로 세우는 묶음(제안). 비어 있으면 세우지 않는다. */
  asideGroups?: RefGroup[];
}

function normalize(g: RefGroup | Ref[]): RefGroup {
  return Array.isArray(g) ? { items: g } : g;
}

export function RefList({
  groups = [],
  onSelect,
  selectedId = null,
  emptyMessage = "연결된 항목이 없습니다",
  showBlockStatus = false,
  showVersionRange = false,
  showVerdict = false,
  onOpenRepo,
  onOpenSession,
  lostMessage = null,
  asideGroups = [],
  errorKind = null,
  errorPath = null,
}: RefListProps) {
  // 읽기 실패면 블록의 자리에 그 한 줄만 둔다(Base/ReadError). 값은 렌더러가 세운다.
  if (errorKind || errorPath) return <ReadError errorKind={errorKind} errorPath={errorPath} />;

  if (lostMessage) {
    return (
      <div className={styles.panel}>
        <p className={styles.empty}>{lostMessage}</p>
      </div>
    );
  }

  const filled = (g: RefGroup) => (g.items?.length ?? 0) > 0;
  const main = groups.map(normalize);
  const aside = asideGroups.filter(filled);
  // 묶음 하나라도 차 있으면 목록이다. 빈 묶음은 자기 글이 있을 때만 머리와 함께 선다.
  const anyFilled = main.some(filled) || aside.length > 0;
  const normalized = anyFilled
    ? [...main.filter((g) => filled(g) || g.emptyMessage), ...aside]
    : [];

  if (normalized.length === 0) {
    return (
      <div className={styles.panel}>
        <p className={styles.empty}>{emptyMessage}</p>
      </div>
    );
  }

  const showLinks = Boolean(onOpenRepo || onOpenSession);

  return (
    <div className={styles.panel}>
      {normalized.map((group, i) => (
        <div key={`${group.label ?? ""}-${i}`} className={styles.group}>
          {group.label && <SectionHeader label={group.label} count={group.items?.length ?? 0} />}
          {!filled(group) && group.emptyMessage && (
            <p className={styles.groupEmpty}>{group.emptyMessage}</p>
          )}
          {group.items?.map((item) => (
            <RefRow
              key={item.id}
              item={showVersionRange && !item.meta ? { ...item, meta: VERSION_RANGE_NONE } : item}
              selected={item.id === selectedId}
              onSelect={onSelect ? () => onSelect(item.id) : undefined}
              showBadge={showBlockStatus || showVerdict}
              showMeta={showVersionRange}
              showLinks={showLinks}
              onOpenRepo={onOpenRepo}
              onOpenSession={onOpenSession}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
