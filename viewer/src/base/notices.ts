/* 블록 바깥에서 정해지는 상황의 글. 화면 파일 exceptions에 적힌 글자 그대로다.
 *
 * 블록은 상황을 알아내지 않는다. 렌더러(08)가 상황을 보고 이 글을 블록의 prop으로
 * 넘긴다. 여기 모아 두는 것은 글자가 화면 파일과 한 곳에서만 어긋나게 하려는 것이다.
 *
 * 고른 것이 사라졌을 때 — 화면 파일은 이 예외를 A01(글로벌 헤더, 새로고침)에 적었지만
 * 글이 서는 자리는 A04다. 그래서 헤더가 아니라 A04의 블록이 `lostMessage`로 받는다.
 *
 *   SCR-003-A04 RefList(BRQ-0008)          '고른 항목이 없습니다'
 *   SCR-004-A04 RefList(BRQ-0008)          '고른 분기가 없습니다'
 *   SCR-005-A04 AreaDetailPanel(BRQ-0012)  '고른 영역이 없습니다'
 *   SCR-006-A04 SummaryCard(BRQ-0004) · A05 RefList(BRQ-0008)  '고른 규칙이 없습니다'
 *   SCR-007-A04 RefList(BRQ-0008)          '고른 변경이 없습니다' */

export const LOST_SELECTION = {
  "SCR-003": "고른 항목이 없습니다",
  "SCR-004": "고른 분기가 없습니다",
  "SCR-005": "고른 영역이 없습니다",
  "SCR-006": "고른 규칙이 없습니다",
  "SCR-007": "고른 변경이 없습니다",
} as const;

/** 링크를 세우지 못한 까닭. ButtonGroup의 `disabledMessage`, SummaryCard 링크의
 *  `disabledMessage`, WaitingNotice의 `actionDisabledMessage`로 넘긴다. */
export const LINK_UNAVAILABLE = {
  /** 주소를 만들지 못했다 (기본) */
  noLink: "연결할 곳이 없습니다",
  /** 아직 파일이 없는 문서 */
  notCreated: "아직 만들어지지 않았습니다",
  /** 상태가 '검토 필요'인데 PR 번호가 없다 */
  prNotOpen: "PR이 아직 열리지 않았습니다",
  /** SCR-006-A04 — owner_agent가 비어 있다 */
  noOwner: "넘길 담당이 적혀 있지 않습니다",
} as const;

/** SCR-005-A05 정책 묶음이 비었을 때. RefList 묶음의 `emptyMessage`로 넘긴다. */
export const NO_POLICY = "걸린 정책이 없습니다";
