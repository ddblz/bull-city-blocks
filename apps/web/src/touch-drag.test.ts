import { describe, expect, it } from "vitest";
import {
  atLeast,
  cardCentre,
  DWELL_MS,
  dwelled,
  dwellOver,
  MIN_ZONE,
  NO_DWELL,
  TOUCH_LIFT,
  zoneAt,
} from "./touch-drag";

const box = (left: number, top: number, w: number, h: number) => ({
  left,
  top,
  right: left + w,
  bottom: top + h,
});

describe("touch numbers (#121)", () => {
  it("are the design numbers", () => {
    expect([TOUCH_LIFT, MIN_ZONE, DWELL_MS]).toEqual([56, 88, 150]);
  });
  it("the card's centre is above the fingertip", () => {
    expect(cardCentre(100, 300)).toEqual({ x: 100, y: 244 });
  });
});

describe("hit test (#121)", () => {
  it("a small zone counts as at least 88 px, around its centre", () => {
    expect(atLeast(box(100, 100, 40, 40))).toEqual(box(76, 76, 88, 88));
    expect(atLeast(box(0, 0, 200, 120))).toEqual(box(0, 0, 200, 120));
  });
  it("uses the card's centre, not the pointer", () => {
    const zones = [{ id: "bank:mine", rect: box(200, 100, 100, 100) }];
    // A finger below the zone: the pointer misses it, the lifted card's centre is inside it.
    const finger = { x: 250, y: 200 + 30 };
    expect(zoneAt(zones, finger.x, finger.y, 0)).toBeNull();
    const c = cardCentre(finger.x, finger.y);
    expect(zoneAt(zones, c.x, c.y, 0)).toBe("bank:mine");
  });
  it("lets a point just outside a small zone hit it", () => {
    const zones = [{ id: "player:p2", rect: box(100, 100, 40, 40) }];
    expect(zoneAt(zones, 90, 120)).toBe("player:p2");
    expect(zoneAt(zones, 60, 120)).toBeNull();
  });
  it("the smaller zone wins where zones overlap", () => {
    const zones = [
      { id: "area:mine", rect: box(0, 0, 600, 200) },
      { id: "set:p1:a", rect: box(50, 50, 100, 100) },
    ];
    expect(zoneAt(zones, 80, 80)).toBe("set:p1:a");
    expect(zoneAt(zones, 400, 80)).toBe("area:mine");
  });
});

describe("dwell (#121)", () => {
  it("a release before the dwell time does not commit; after it, it does", () => {
    const d = dwellOver(NO_DWELL, "area:play", 1000);
    expect(dwelled(d, 1000 + DWELL_MS - 1)).toBeNull();
    expect(dwelled(d, 1000 + DWELL_MS)).toBe("area:play");
  });
  it("moving to another zone, or off every zone, restarts the clock", () => {
    let d = dwellOver(NO_DWELL, "a", 0);
    d = dwellOver(d, "a", 100); // still on a: unchanged
    expect(dwelled(d, DWELL_MS)).toBe("a");
    d = dwellOver(d, "b", 200);
    expect(dwelled(d, 200 + DWELL_MS - 1)).toBeNull();
    d = dwellOver(d, null, 300);
    expect(dwelled(d, 10_000)).toBeNull();
  });
});
