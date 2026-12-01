import { Fragment, useId } from "react";
import { ScopeChip } from "../../base/ScopeChip/ScopeChip";
import styles from "./ScopePicker.module.css";

/* BRQ-0020 범위 고르개 — 프로젝트 블록 0.2.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 19:1056 (Block/ScopePicker)
 *          state=Default 19:1028 · state=Empty 19:1049
 *          섹션 '05 Blocks · SCR-008 · 추가 요청' 19:1027
 * 베이스   Base/ScopeChip 18:1057 (State=Default 18:1051 · State=Active 18:1054)
 * 쓰는 곳   SCR-004-A08 범위 고르개
 * 버전 범위 ^0
 *
 * 레지스트리에 맞는 블록이 없어 프로젝트 블록으로 만들었고 등록 요청이
 * BRQ-0020이다. 코드 연결이 없으므로 prop 이름은 화면설계서 9절이 제안한
 * 다섯을 **글자 그대로** 받았다(POL-026).
 *
 *   scopes · activeScopeId · onScopeChange · showCounts · emptyMessage
 *
 * **거르는 블록이 아니라 보는 범위를 바꾸는 블록이다.** 정보 구조도 6절이
 * 가른 근거 넷을 그대로 따른다. ① 고르는 조건을 사용자가 만들지 않고
 * `ia.json`이 정한 묶음뿐이다. ② 아무것도 빼지 않는다 — 범위 밖으로 나가는
 * 선은 A03이 꼬리표로 모두 보인다. ③ '전체'가 선택지로 남는다(R7).
 * ④ 그래서 SCR-004-A01의 '다이어그램을 거르는 검색을 두지 않는다'와
 * 어긋나지 않는다. 검색 칸을 두지 않는다.
 *
 * **묶음도 수도 차례도 만들지 않는다**(REQ-020, R8). `scopes`는 `ia.json`의
 * `work_units`에서 읽혀 넘어온 것이고 블록은 받은 차례 그대로 늘어놓는다.
 *
 * 예외 셋을 이 블록이 받는다(SCR-004-A08).
 *   - 작업 단위가 하나도 없으면 '작업 단위가 없습니다'를 보이고 '전체'만 남긴다
 *   - `ia.json`을 읽지 못하면 '읽지 못했습니다'와 파일 경로를 보인다
 *   - `ia.json`이 깨져 있으면 '읽을 수 없습니다'를 보인다
 * 뒤의 둘은 `errorPath`와 `errorKind`가 받는다. 이 블록이 읽는 파일은
 * `ia.json` 하나이고, 문서의 항목 목록 자리에서 같은 일이 나는 것은
 * BRQ-0007 문서 항목 목록의 몫이다 — 그쪽은 건드리지 않았다.
 * 나머지 넷은 A03 다이어그램과 A06 빈 상태가 받는 예외다.
 *
 * 0.2.0에서 **보이는 모양만** 시안(state=Default 19:1028 · state=Empty 19:1049)에
 * 맞췄다. 받는 prop도 예외 처리도 그대로다.
 *   - '보는 범위'가 `aria-label` 속에만 있던 것을 칩 왼쪽에 **보이는 글자**로 뒀다.
 *     radiogroup의 접근 이름은 `aria-labelledby`로 그 글자를 가리켜 지켰다
 *   - 빈 상태의 차례를 시안대로 '보는 범위' → 빈 안내 → '전체' 칩으로 바꿨다
 *   - '전체' 칩 앞에 얇은 세로 구분선을 뒀다. 묶음과 '전체'를 가르는 금이다
 * 여백·색·칩 모양도 시안의 값으로 맞췄다. ScopePicker.module.css와
 * Base/ScopeChip의 CSS에 무엇을 어떻게 쟀는지 적었다.
 */

/** 묶지 않고 보는 자리. 작업 단위 ID가 아니다(R7).
 *
 * `src/data/screenState.ts`의 `ALL_SCOPE`와 같은 글자다. 블록은 데이터 층을
 * 읽지 않으므로 값을 여기에도 둔다. 둘이 갈리면 '전체'가 묶음으로 세어진다. */
export const ALL_SCOPE = "전체";

export interface Scope {
  /** 작업 단위 ID이거나 '전체'다. */
  id: string;
  /** 칩에 보일 이름. 없으면 ID를 그대로 보인다. */
  label?: string;
  /** `flow_scope.counts.nodes`에 적힌 노드 수. 없으면 보이지 않는다. */
  count?: number | null;
}

export interface ScopePickerProps {
  /** 늘어놓을 범위. 받은 차례 그대로 둔다. 끝의 '전체'도 목록의 일부다. */
  scopes?: Scope[];
  /** 지금 고른 범위. */
  activeScopeId?: string | null;
  /** 범위를 고쳤을 때. 고른 범위의 ID를 넘긴다. */
  onScopeChange?: (scopeId: string) => void;
  /** 묶음마다 노드 수를 함께 보일지. */
  showCounts?: boolean;
  /** 작업 단위가 하나도 없을 때 보일 말. */
  emptyMessage?: string;
  /**
   * 읽지 못했거나 깨져 있는 파일의 경로. **설계 props에 없는 prop이다(제안).**
   *
   * SCR-004-A08의 예외 6번이 "`ia.json`을 읽지 못하면 고르개 자리에
   * '읽지 못했습니다'와 파일 경로를 보인다"고 적었는데 그것을 담을 자리가
   * `props` 다섯에 없다. BLK-0001의 `onSearch`와 같은 꼴로 비워 두고
   * 넘긴다 — 설계와 블록 가운데 어느 쪽을 고칠지는 사람이 정한다(POL-026).
   */
  errorPath?: string | null;
  /**
   * 무엇이 잘못됐는지. **설계 props에 없는 prop이다(제안).**
   *
   *   missing  파일을 읽지 못했다 (예외 3·6번)
   *   broken   읽었는데 JSON이 깨져 있다 (예외 4번)
   *
   * 둘을 섞지 않는다. 화면설계서도 다른 문구를 적었다.
   */
  errorKind?: "missing" | "broken";
}

/** 잘못의 종류 → 사람에게 보이는 글. 화면설계서의 문구를 글자 그대로 쓴다. */
const ERROR_LABEL: Record<string, string> = {
  missing: "읽지 못했습니다",
  broken: "읽을 수 없습니다",
};

export function ScopePicker({
  scopes = [],
  activeScopeId = null,
  onScopeChange,
  showCounts = false,
  emptyMessage = "작업 단위가 없습니다",
  errorPath = null,
  errorKind = "missing",
}: ScopePickerProps) {
  // '전체'는 묶음이 아니다. 묶음이 하나도 없는지는 '전체'를 뺀 나머지로 가린다.
  const units = scopes.filter((s) => s.id !== ALL_SCOPE);
  const empty = units.length === 0;
  const labelId = useId();

  return (
    <div className={styles.bar}>
      {/* 시안은 '보는 범위'를 칩 왼쪽에 보이는 글자로 둔다. 숨기지 않는다.
          그래도 radiogroup의 접근 이름은 사라지지 않게 이 글자를 가리킨다. */}
      <span className={styles.label} id={labelId}>
        보는 범위
      </span>

      {/* 예외 5번. 묶음을 지어내지 않고 '전체'만 남은 채로 까닭을 적는다.
          시안(state=Empty 19:1049)의 차례가 레이블 → 이 안내 → '전체' 칩이라
          칩 묶음보다 앞에 둔다. */}
      {empty && <span className={styles.empty}>{emptyMessage}</span>}

      <div className={styles.chips} role="radiogroup" aria-labelledby={labelId}>
        {/* 차례도 이름도 ia.json의 것이다. 뷰어가 다시 정렬하지 않는다(POL-009). */}
        {scopes.map((scope) => (
          <Fragment key={scope.id}>
            {/* 시안은 '전체' 앞에 얇은 세로 금을 둔다. 묶음과 '전체'는 다른
                것이라는 표시이지 고를 수 있는 것이 아니라 읽히지 않게 둔다. */}
            {scope.id === ALL_SCOPE && (
              <span className={styles.divider} aria-hidden="true" />
            )}
            <ScopeChip
              label={scope.label ?? scope.id}
              count={scope.count ?? null}
              showCount={showCounts}
              active={scope.id === activeScopeId}
              onSelect={() => onScopeChange?.(scope.id)}
            />
          </Fragment>
        ))}
      </div>

      {/* 예외 4·6번. 범위를 '전체'로 두는 것은 값을 세우는 쪽이 하고,
          블록은 무엇이 잘못됐는지와 어느 파일인지를 보인다. */}
      {errorPath && (
        <span className={styles.failed}>
          <span>{ERROR_LABEL[errorKind] ?? ERROR_LABEL.missing}</span>
          <span className={styles.path}>{errorPath}</span>
        </span>
      )}
    </div>
  );
}
