import { ItemRow, type Item } from "../../base/ItemRow/ItemRow";
import styles from "./ItemList.module.css";
import { ReadError, type ReadErrorKind } from "../../base/ReadError/ReadError";

/* BRQ-0007 문서 항목 목록 · BRQ-0014 판정 결과 목록 — 0.2.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 8:801 (Block/ItemList)
 *
 * **컴포넌트 하나가 등록 요청 둘을 덮는다**(D-4: 구현은 공유, BRQ 번호 유지).
 *
 *   BRQ-0007  SCR-003-A03 문서 항목 · SCR-007-A03 변경 목록
 *             showOrigin — ai는 'AI 생성', human은 '사람 수정', 그 밖은 표시 없음
 *   BRQ-0014  SCR-006-A03 규칙별 판정
 *             showVerdict — 통과·실패 둘뿐(POL-018). 줄이 없으면 '판정 없음'이고
 *             누를 수 없다. 둘 밖의 값은 '알 수 없음'이다(0.2.0, Base/ItemRow).
 *
 * **순서는 파일에 적힌 그대로 두고 다시 정렬하지 않는다**(POL-009).
 * 누르면 화면을 옮기지 않고 옆 패널만 바뀐다.
 *
 * 0.2.0 (2026-12-04, 구현 검증 IQ-05) — errorKind·errorPath를 받는다. 값이 서면 블록의
 * 자리에 '읽지 못했습니다'와 경로, 또는 '읽을 수 없습니다' 한 줄만 둔다(Base/ReadError).
 * 설계 props에 없는 제안이다. */

export interface ItemListProps {
  items?: Item[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  showOrigin?: boolean;
  showVerdict?: boolean;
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

export function ItemList({
  items = [],
  selectedId = null,
  onSelect,
  showOrigin = false,
  showVerdict = false,
  emptyMessage = "항목이 없습니다",
  errorKind = null,
  errorPath = null,
}: ItemListProps) {
  // 읽기 실패면 블록의 자리에 그 한 줄만 둔다(Base/ReadError). 값은 렌더러가 세운다.
  if (errorKind || errorPath) return <ReadError errorKind={errorKind} errorPath={errorPath} />;

  if (items.length === 0) {
    return <div className={styles.list}><p className={styles.empty}>{emptyMessage}</p></div>;
  }

  return (
    <div className={styles.list}>
      {items.map((item) => (
        <ItemRow
          key={item.id}
          item={item}
          selected={item.id === selectedId}
          onSelect={onSelect ? () => onSelect(item.id) : undefined}
          showOrigin={showOrigin}
          showVerdict={showVerdict}
        />
      ))}
    </div>
  );
}
