import type { Box, Zone } from "./touch-drag";

/** How far (px) outside a legal target's edge a mouse drop still counts as on it (#193). */
export const REACH = 40;

/** Straight-line distance (px) from a point to a box; 0 inside it. */
export function distanceTo(rect: Box, x: number, y: number): number {
  const dx = Math.max(rect.left - x, 0, x - rect.right);
  const dy = Math.max(rect.top - y, 0, y - rect.bottom);
  return Math.hypot(dx, dy);
}

const areaOf = (r: Box) => (r.right - r.left) * (r.bottom - r.top);

/**
 * The legal target a mouse drop at (x, y) lands on: the nearest zone within `reach` px of its edge.
 * Only the zones passed in (the legal ones) are considered. Under the pointer beats nearby; among
 * zones under the pointer the smallest wins, so a set inside your row beats the row. Two zones
 * equally near but not under the pointer is a near miss with no answer: `null`.
 */
export function nearestTarget(
  zones: readonly Zone[],
  x: number,
  y: number,
  reach = REACH,
): string | null {
  let best: Zone | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  let tied = false;
  for (const z of zones) {
    const d = distanceTo(z.rect, x, y);
    if (d > reach) continue;
    if (d < bestD) {
      best = z;
      bestD = d;
      tied = false;
    } else if (d === bestD) {
      if (d === 0 && best && areaOf(z.rect) < areaOf(best.rect)) best = z;
      else if (d > 0) tied = true;
    }
  }
  return best && !tied ? best.id : null;
}
