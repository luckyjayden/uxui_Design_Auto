import chevronRight from "../../assets/icons/chevron-right-dark.svg";
import { Badge, toneOf } from "../../base/Badge/Badge";
import { IdTag } from "../../base/IdTag/IdTag";
import { ScreenChip } from "../../base/ScreenChip/ScreenChip";
import styles from "./WorkUnitList.module.css";
import { ReadError, type ReadErrorKind } from "../../base/ReadError/ReadError";

/* BRQ-0018 작업 단위 묶음 목록 — 프로젝트 블록 0.2.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 19:1183 (Block/WorkUnitList)
 *          state=Default 19:1058 · state=Empty 19:1180
 *          섹션 '05 Blocks · SCR-008 · 추가 요청' 19:1027
 * 베이스   Base/ScreenChip 18:1066 (State=Default 18:1058 · State=Selected 18:1062)
 *          Base/IdTag 1:170 · Base/Badge 1:157을 그대로 받아 쓴다
 * 쓰는 곳   SCR-008-A06 작업 단위 묶음 목록
 * 버전 범위 ^0
 *
 * 레지스트리에 맞는 블록이 없어 프로젝트 블록으로 만들었고 등록 요청이
 * BRQ-0018이다. 코드 연결이 없으므로 prop 이름은 화면설계서 9절이 제안한
 * 일곱을 **글자 그대로** 받았다(POL-026).
 *
 *   units · selectedUnitId · onSelectUnit · onSelectScreen · onOpenFlow
 *   showStatus · emptyMessage
 *
 * **묶음도 수도 차례도 만들지 않는다**(REQ-020, POL-004). `units`는
 * `ia.json`의 `work_units`에서 읽혀 넘어온 것이고 블록은 받은 차례 그대로
 * 늘어놓는다. 속한 화면도 묶음이 적어 둔 차례 그대로다(POL-009).
 *
 * 누르는 자리가 셋이다. 셋이 서로 다른 일을 한다(9절의 BRQ-0008과 가른 표).
 *   머리        `onSelectUnit(unitId)`   지도의 강조가 바뀐다. 화면을 옮기지 않는다
 *   화면 칩      `onSelectScreen(screenId)` 지도에서 그 카드를 고른 것과 같아진다
 *   플로우 보기   `onOpenFlow(unitId)`      플로우 미리보기(SCR-004)로 간다
 * 셋 다 중첩되지 않게 **형제 버튼**으로 둔다. 머리를 줄 전체로 넓히면 그 안에
 * 버튼이 들어가 못 쓰는 마크업이 된다.
 *
 * **상태 배지를 블록이 다시 세지 않는다.** `_meta/status.json`의 `work_units`에서
 * 읽혀 넘어온 값을 POL-005의 다섯 값으로 그대로 보인다. 묶음 한 줄에 작업 단위
 * 하나라 POL-006의 '뒤처진 쪽' 규칙은 여기서 쓰지 않는다(A06 디스크립션 3번).
 *
 * 예외 셋을 이 블록이 받는다(SCR-008-A06).
 *   - 작업 단위가 하나도 없으면 '작업 단위가 없습니다'를 보인다 → `emptyMessage`
 *   - 묶음에 속한 화면이 하나도 없으면 '속한 화면이 없습니다'를 보이고
 *     '이 묶음의 유저 플로우 보기'는 그대로 누를 수 있게 둔다 → NO_SCREENS
 *   - 상태 파일에 그 묶음의 줄이 없으면 '대기'로 보인다 → WAITING
 * 다섯 값에 없는 상태는 Base/Badge의 '알 수 없음' 꼴(점선)로 구분해 보인다
 * (POL-005). 나머지 예외는 A03 지도와 A02·A05가 받는다.
 *
 * 0.2.0 (2026-12-04, 구현 검증 IQ-05) — errorKind·errorPath를 받는다. 값이 서면 블록의
 * 자리에 '읽지 못했습니다'와 경로, 또는 '읽을 수 없습니다' 한 줄만 둔다(Base/ReadError).
 * 설계 props에 없는 제안이다. */

/** 사람에게 보이는 글. 화면설계서의 문구를 글자 그대로 쓴다. */
const FLOW_LABEL = "이 묶음의 유저 플로우 보기";
/** 예외 9번. 묶음에 속한 화면이 하나도 없을 때. */
const NO_SCREENS = "속한 화면이 없습니다";
/** 예외 3번. 상태 파일에 그 묶음의 줄이 없을 때. 지어내는 값이 아니라 정해진 값이다. */
const WAITING = "대기";

export interface UnitScreen {
  /** 화면 ID. `work_units.screens`에 적힌 것이다. */
  id: string;
  /** 화면 이름. `ia.json`의 `items`에서 찾은 것이고 없으면 비운다. */
  title?: string;
  /** 끊긴 참조. `items`에 그 화면이 없다(POL-011). */
  broken?: boolean;
}

export interface WorkUnit {
  /** 작업 단위 ID. WU-000 꼴이다. */
  id: string;
  title?: string;
  /** 화면설계서의 그 묶음 상태. 없으면 '대기'로 보인다. */
  state?: string | null;
  /** 그 묶음에 속한 화면. 차례를 다시 정하지 않는다(POL-009). */
  screens?: UnitScreen[];
}

export interface WorkUnitListProps {
  /** 늘어놓을 묶음. 받은 차례 그대로 둔다. */
  units?: WorkUnit[];
  /** 지금 고른 묶음. */
  selectedUnitId?: string | null;
  /** 묶음 머리를 눌렀을 때. 묶음 ID를 넘긴다. */
  onSelectUnit?: (unitId: string) => void;
  /** 묶음의 화면 칩을 눌렀을 때. 화면 ID를 넘긴다. */
  onSelectScreen?: (screenId: string) => void;
  /** '이 묶음의 유저 플로우 보기'를 눌렀을 때. 묶음 ID를 넘긴다. */
  onOpenFlow?: (unitId: string) => void;
  /** 상태 배지를 붙일지. 화면설계서 12절이 붙이기로 정했다. */
  showStatus?: boolean;
  /** 작업 단위가 하나도 없을 때 보일 말. */
  emptyMessage?: string;
  /**
   * 지도에서 고른 화면. **설계 props에 없는 prop이다(제안).**
   *
   * 시안 19:1058이 묶음 안의 화면 칩 하나를 State=Selected(18:1062)로 그리고,
   * A06의 인터랙션 2번도 "지도에서 그 화면 카드를 고른 것과 같게 둔다"고
   * 적었는데 **무엇이 고른 것인지 받을 자리가 props 일곱에 없다.**
   * BRQ-0020의 `errorPath`·`errorKind`와 같은 꼴로 비워 두고 넘긴다 —
   * 설계와 블록 가운데 어느 쪽을 고칠지는 사람이 정한다(POL-026).
   * 08이 넘기기 전에는 null이라 어느 칩도 고른 꼴이 되지 않는다.
   */
  selectedScreenId?: string | null;
  /**
   * 읽기 실패의 종류. **설계 props에 없는 prop이다(제안, 2026-12-04 결정).**
   * 'missing'이면 '읽지 못했습니다'와 경로, 'broken'이면 '읽을 수 없습니다'를
   * 블록의 자리에 한 줄로 보이고 나머지는 그리지 않는다(Base/ReadError).
   */
  errorKind?: ReadErrorKind | null;
  /** 읽지 못했거나 깨진 파일의 저장소 경로(제안). 렌더러가 넘긴다. */
  errorPath?: string | null;
}

export function WorkUnitList({
  units = [],
  selectedUnitId = null,
  onSelectUnit,
  onSelectScreen,
  onOpenFlow,
  showStatus = false,
  emptyMessage = "작업 단위가 없습니다",
  selectedScreenId = null,
  errorKind = null,
  errorPath = null,
}: WorkUnitListProps) {
  // 읽기 실패면 블록의 자리에 그 한 줄만 둔다(Base/ReadError). 값은 렌더러가 세운다.
  if (errorKind || errorPath) return <ReadError errorKind={errorKind} errorPath={errorPath} />;

  // 예외 8번. 묶음을 지어내지 않고 자리에 까닭만 적는다.
  if (units.length === 0) {
    return (
      <div className={styles.list}>
        <p className={styles.empty}>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ul className={styles.list}>
      {units.map((unit) => {
        const picked = unit.id === selectedUnitId;
        // 예외 3번. 상태 파일에 그 줄이 없으면 '대기'다.
        const state = unit.state || WAITING;
        const screens = unit.screens ?? [];
        return (
          <li
            key={unit.id}
            className={`${styles.unit} ${picked ? styles.picked : ""}`}
            data-unit-id={unit.id}
          >
            {/* 머리를 누르면 지도의 강조가 바뀐다. 화면은 옮기지 않는다. */}
            <button
              type="button"
              aria-pressed={picked}
              className={styles.head}
              onClick={() => onSelectUnit?.(unit.id)}
            >
              <IdTag label={unit.id} />
              <span className={styles.title}>{unit.title ?? ""}</span>
              {/* 다섯 값 밖이면 Base/Badge가 '알 수 없음' 꼴로 구분한다(POL-005). */}
              {showStatus && <Badge label={state} tone={toneOf(state)} />}
            </button>

            <div className={styles.screens}>
              {screens.length === 0 ? (
                // 예외 9번. 화면을 지어내지 않고, 아래의 플로우 보기는 그대로 둔다.
                <span className={styles.none}>{NO_SCREENS}</span>
              ) : (
                screens.map((s) => (
                  <ScreenChip
                    key={s.id}
                    screenId={s.id}
                    title={s.title}
                    broken={s.broken}
                    selected={s.id === selectedScreenId}
                    onSelect={() => onSelectScreen?.(s.id)}
                  />
                ))
              )}
            </div>

            {/* 이 줄만 다른 화면으로 나간다(UF-045 → UF-015). 범위는 뷰어가
                다시 가르지 않고 묶음 ID를 그대로 넘긴다(WF-045, POL-012). */}
            <button
              type="button"
              className={styles.flow}
              aria-label={`${unit.id} ${FLOW_LABEL}`}
              onClick={() => onOpenFlow?.(unit.id)}
            >
              <span>{FLOW_LABEL}</span>
              <img className={styles.chevron} src={chevronRight} alt="" aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
