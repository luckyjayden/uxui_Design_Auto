import { ProjectCard, type Project } from "../../base/ProjectCard/ProjectCard";
import styles from "./ProjectCardList.module.css";
import { ReadError, type ReadErrorKind } from "../../base/ReadError/ReadError";

/* BRQ-0001 프로젝트 카드 목록 — 0.2.0
 *
 * 디자인   Figma 6sNGJRUgMlVSCDuym6e08z  node 6:486 (Block/ProjectCardList)
 * 쓰는 곳   SCR-001-A02
 *
 * `keyword`로 **이미 읽어 둔 목록의 이름만 거른다.** 저장소를 다시 뒤지지
 * 않는다(SCR-001-A01의 디스크립션 2번).
 *
 * 0.2.0 (2026-12-04, 구현 검증 IQ-05) — errorKind·errorPath를 받는다. 값이 서면 블록의
 * 자리에 '읽지 못했습니다'와 경로, 또는 '읽을 수 없습니다' 한 줄만 둔다(Base/ReadError).
 * 설계 props에 없는 제안이다. */

export interface ProjectCardListProps {
  items?: Project[];
  onSelect?: (id: string) => void;
  selectedId?: string | null;
  /** 이름을 거르는 말. */
  keyword?: string;
  emptyMessage?: string;
  /** 거른 결과가 없을 때. 설계가 제목을 바꾸라고 했다(BLK-0012의 설명). */
  noResultMessage?: string;
  /**
   * 읽기 실패의 종류. **설계 props에 없는 prop이다(제안, 2026-12-04 결정).**
   * 'missing'이면 '읽지 못했습니다'와 경로, 'broken'이면 '읽을 수 없습니다'를
   * 블록의 자리에 한 줄로 보이고 나머지는 그리지 않는다(Base/ReadError).
   */
  errorKind?: ReadErrorKind | null;
  /** 읽지 못했거나 깨진 파일의 저장소 경로(제안). 렌더러가 넘긴다. */
  errorPath?: string | null;
}

export function ProjectCardList({
  items = [],
  onSelect,
  selectedId = null,
  keyword,
  emptyMessage = "볼 수 있는 프로젝트가 없습니다",
  noResultMessage = "검색 결과가 없습니다",
  errorKind = null,
  errorPath = null,
}: ProjectCardListProps) {
  // 읽기 실패면 블록의 자리에 그 한 줄만 둔다(Base/ReadError). 값은 렌더러가 세운다.
  if (errorKind || errorPath) return <ReadError errorKind={errorKind} errorPath={errorPath} />;

  const q = (keyword ?? "").trim().toLowerCase();
  const shown = q
    ? items.filter((p) => `${p.name ?? ""} ${p.id}`.toLowerCase().includes(q))
    : items;

  if (shown.length === 0) {
    return (
      <div className={styles.grid}>
        <p className={styles.empty}>{items.length === 0 ? emptyMessage : noResultMessage}</p>
      </div>
    );
  }

  return (
    <div className={styles.grid}>
      {shown.map((p) => (
        <ProjectCard
          key={p.id}
          project={p}
          selected={p.id === selectedId}
          onSelect={onSelect ? () => onSelect(p.id) : undefined}
        />
      ))}
    </div>
  );
}
