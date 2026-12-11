/** How far a row of set piles must overlap to fit one line (#247). */
export interface RowFit {
  /** Pixels each pile after the first slides under its left neighbour; 0 means they already fit. */
  overlap: number;
  /** Even the tightest overlap does not fit: the row falls back to scrolling. */
  scroll: boolean;
}

/** The part of a pile that always stays visible, so it stays a 44px tap target. */
export const MIN_VISIBLE = 44;

/** Overlap just enough to fit `count` piles of `itemWidth` (with `gap` between) into `width`. */
export function rowFit(count: number, width: number, itemWidth: number, gap: number): RowFit {
  if (count < 2 || width <= 0 || itemWidth <= 0) return { overlap: 0, scroll: false };
  const natural = count * itemWidth + (count - 1) * gap;
  if (natural <= width) return { overlap: 0, scroll: false };
  const need = Math.ceil((natural - width) / (count - 1));
  const max = Math.max(0, itemWidth - MIN_VISIBLE);
  return { overlap: Math.min(need, max), scroll: need > max };
}
