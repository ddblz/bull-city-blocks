/** One card in the fan. Lengths are px, angles are degrees. */
export interface FanSlot {
  /** The card's left edge in the frame when it is tilted (the pivot shift is already taken out). */
  left: number;
  /** The card's left edge when it is not tilted (reduced motion). */
  flatLeft: number;
  /** Tilt, clockwise positive. */
  rotate: number;
  /** Drop of the card's centre caused by the tilt about the pivot. */
  drop: number;
  /** Stacking order: the middle card is on top, so it is whole. */
  z: number;
}

export interface FanInput {
  count: number;
  /** Width of the area the hand lives in. */
  frame: number;
  cardWidth: number;
  cardHeight: number;
  /** How far below its own centre each card pivots. */
  pivot: number;
  /** Largest tilt step between neighbours, and the largest tilt at either end. */
  maxStep?: number;
  maxTilt?: number;
}

export interface Fan {
  slots: FanSlot[];
  /** Height the fan needs: the card plus the drop of the outer cards. */
  height: number;
}

const rad = (d: number) => (d * Math.PI) / 180;

/**
 * Lay a hand out as a fan (#118). Cards pivot far below themselves, so tilting one moves it
 * sideways by `pivot·sin(θ)` and down by `pivot·(1−cos θ)`. The cards' centres are spread evenly,
 * and each card's `left` has its own pivot shift taken out so it lands where it should. The
 * spacing then shrinks until the tilted outer cards, corners included, stay inside the frame.
 */
export function fanLayout(input: FanInput): Fan {
  const { count: n, frame, cardWidth: w, cardHeight: h, pivot } = input;
  const maxStep = input.maxStep ?? 4;
  const maxTilt = input.maxTilt ?? 14;
  if (n <= 0) return { slots: [], height: h };
  const step = n > 1 ? Math.min(maxStep, (2 * maxTilt) / (n - 1)) : 0;
  const mid = (n - 1) / 2;
  const extent = (theta: number) =>
    (w / 2) * Math.cos(rad(theta)) + (h / 2) * Math.abs(Math.sin(rad(theta)));
  const outer = extent(mid * step);
  const spacing = n > 1 ? Math.max(4, Math.min(w * 0.75, (frame / 2 - outer) / mid)) : 0;
  const slots = Array.from({ length: n }, (_, i): FanSlot => {
    const c = i - mid;
    const rotate = c * step;
    const centre = frame / 2 + c * spacing;
    return {
      left: centre - w / 2 - pivot * Math.sin(rad(rotate)),
      flatLeft: centre - w / 2,
      rotate,
      drop: pivot * (1 - Math.cos(rad(rotate))),
      z: n - Math.round(Math.abs(c)),
    };
  });
  const maxDrop = Math.max(...slots.map((s) => s.drop));
  return { slots, height: h + maxDrop };
}
