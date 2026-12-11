/** How far a row of set piles must overlap to fit (#247). */
export interface RowFit {
  /** Pixels each pile after the first slides under its left neighbour; 0 means they already fit. */
  overlap: number;
}

/** The part of a pile that always stays visible, so it stays a 44px tap target. */
export const MIN_VISIBLE = 44;

/**
 * Overlap just enough to fit `count` piles of `itemWidth` (with `gap` between) into one line of
 * `width`. Never more than leaves MIN_VISIBLE showing: past that the piles wrap onto another line.
 */
export function rowFit(count: number, width: number, itemWidth: number, gap: number): RowFit {
  if (count < 2 || width <= 0 || itemWidth <= 0) return { overlap: 0 };
  const natural = count * itemWidth + (count - 1) * gap;
  if (natural <= width) return { overlap: 0 };
  // Compressed sets lose their gap, and the row pads its right edge by one overlap (see table.css).
  const need = Math.ceil((count * itemWidth - width) / (count - 1));
  return { overlap: Math.min(need, Math.max(0, itemWidth - MIN_VISIBLE)) };
}
