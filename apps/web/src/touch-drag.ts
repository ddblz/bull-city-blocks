/**
 * Touch dragging numbers and rules (#121), from docs/design/table-redesign. Pure: no DOM, no clock
 * of its own, so each rule is tested with plain numbers.
 */

/** The card rides this far (px) above the fingertip, so the finger does not hide it. */
export const TOUCH_LIFT = 56;
/** A drop zone counts as at least this big (px) for a finger, whatever its size on screen. */
export const MIN_ZONE = 88;
/** A zone must be hovered this long (ms) before a release on it commits; a flick cannot. */
export const DWELL_MS = 150;
/** A touch held this long (ms) without moving starts a drag; sooner it is a scroll or a tap. */
export const LONG_PRESS_MS = 250;
/** Finger travel (px) before the long press that means "scrolling": the press is dropped. */
export const PRESS_SLOP = 10;

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface Zone {
  id: string;
  rect: Box;
}

/** Where the dragged card's centre is, for a finger at (x, y): `lift` px above it. */
export const cardCentre = (x: number, y: number, lift = TOUCH_LIFT) => ({ x, y: y - lift });

/** `rect` grown, around its centre, to be at least `min` wide and tall. */
export function atLeast(rect: Box, min = MIN_ZONE): Box {
  const gx = Math.max(0, (min - (rect.right - rect.left)) / 2);
  const gy = Math.max(0, (min - (rect.bottom - rect.top)) / 2);
  return {
    left: rect.left - gx,
    top: rect.top - gy,
    right: rect.right + gx,
    bottom: rect.bottom + gy,
  };
}

/**
 * The zone a point is in, each zone counting as at least `min` px. Where zones overlap the
 * smallest on screen wins, so a set inside your row beats the row.
 */
export function zoneAt(
  zones: readonly Zone[],
  x: number,
  y: number,
  min = MIN_ZONE,
): string | null {
  let best: string | null = null;
  let area = Number.POSITIVE_INFINITY;
  for (const z of zones) {
    const g = atLeast(z.rect, min);
    if (x < g.left || x > g.right || y < g.top || y > g.bottom) continue;
    const a = (z.rect.right - z.rect.left) * (z.rect.bottom - z.rect.top);
    if (a < area) {
      best = z.id;
      area = a;
    }
  }
  return best;
}

/** Which zone is hovered, and since when (ms on any clock). */
export interface Dwell {
  target: string | null;
  since: number;
}
export const NO_DWELL: Dwell = { target: null, since: 0 };

/** The dwell after the card is over `target` at `now`: unchanged while it stays on one zone. */
export const dwellOver = (d: Dwell, target: string | null, now: number): Dwell =>
  d.target === target ? d : { target, since: now };

/** The zone a release at `now` commits to: the one hovered for `DWELL_MS`, else none. */
export const dwelled = (d: Dwell, now: number): string | null =>
  d.target !== null && now - d.since >= DWELL_MS ? d.target : null;
