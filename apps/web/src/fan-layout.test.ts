import { describe, expect, it } from "vitest";
import { type FanInput, fanLayout } from "./fan-layout";

const base = (count: number, frame: number): FanInput => ({
  count,
  frame,
  cardWidth: frame < 640 ? 59 : 128,
  cardHeight: frame < 640 ? 70 : 179,
  pivot: 300,
});
const rad = (d: number) => (d * Math.PI) / 180;

describe("fanLayout (#118)", () => {
  it("positions stay inside the frame for 1 to 9 cards at 390 and 1280 px", () => {
    for (const frame of [358, 390, 1024, 1280]) {
      for (let n = 1; n <= 9; n++) {
        const input = base(n, frame);
        const { slots } = fanLayout(input);
        expect(slots).toHaveLength(n);
        for (const s of slots) {
          const centre = s.left + input.cardWidth / 2 + input.pivot * Math.sin(rad(s.rotate));
          const half =
            (input.cardWidth / 2) * Math.cos(rad(s.rotate)) +
            (input.cardHeight / 2) * Math.abs(Math.sin(rad(s.rotate)));
          expect(centre - half).toBeGreaterThanOrEqual(-0.001);
          expect(centre + half).toBeLessThanOrEqual(frame + 0.001);
          expect(s.flatLeft).toBeGreaterThanOrEqual(-0.001);
          expect(s.flatLeft + input.cardWidth).toBeLessThanOrEqual(frame + 0.001);
        }
      }
    }
  });

  it("neighbours overlap but the centre card is whole", () => {
    const { slots } = fanLayout(base(9, 358));
    const w = 59;
    for (let i = 1; i < slots.length; i++) {
      const a = slots[i - 1];
      const b = slots[i];
      expect((b?.flatLeft ?? 0) - (a?.flatLeft ?? 0)).toBeLessThan(w);
    }
    const top = Math.max(...slots.map((s) => s.z));
    expect(slots.filter((s) => s.z === top)).toHaveLength(1);
    expect(slots[4]?.z).toBe(top);
    // an odd hand's middle card has no tilt and nothing above it
    expect(slots[4]?.rotate).toBe(0);
  });

  it("outer cards account for the pivot shift", () => {
    const { slots } = fanLayout(base(7, 1280));
    const first = slots[0];
    const last = slots[6];
    // a tilted card is moved sideways by the pivot, so its left differs from its flat left
    expect(first?.rotate).toBeLessThan(0);
    expect(last?.rotate).toBeGreaterThan(0);
    expect((first?.left ?? 0) - (first?.flatLeft ?? 0)).toBeCloseTo(
      -300 * Math.sin(rad(first?.rotate ?? 0)),
      6,
    );
    expect(first?.left).toBeGreaterThan(first?.flatLeft ?? 0);
    expect(last?.left).toBeLessThan(last?.flatLeft ?? 0);
    expect(slots[3]?.left).toBe(slots[3]?.flatLeft);
  });

  it("the hand is centred and one card is not tilted", () => {
    const { slots } = fanLayout(base(1, 1280));
    expect(slots[0]?.rotate).toBe(0);
    expect((slots[0]?.left ?? 0) + 64).toBeCloseTo(640);
  });
});
