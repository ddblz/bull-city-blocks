import { describe, expect, it } from "vitest";
import { nearestTarget } from "./nearest-target";

const box = (left: number, top: number, right: number, bottom: number) => ({
  left,
  top,
  right,
  bottom,
});
const zones = [
  { id: "a", rect: box(100, 100, 200, 200) },
  { id: "b", rect: box(300, 100, 400, 200) },
];

describe("nearestTarget (#193)", () => {
  it("nearest legal target within 40 px wins", () => {
    expect(nearestTarget(zones, 230, 150)).toBe("a"); // 30 px right of a
    expect(nearestTarget(zones, 270, 150)).toBe("b"); // 30 px left of b, 70 from a
  });
  it("a drop farther than 40 px from every target picks none", () => {
    expect(nearestTarget(zones, 245, 150)).toBeNull();
    expect(nearestTarget(zones, 150, 260)).toBeNull();
  });
  it("ties pick none", () => {
    expect(nearestTarget(zones, 250, 150)).toBeNull(); // 50 from each, out of reach
    expect(nearestTarget(zones, 250, 150, 60)).toBeNull(); // equally near, in reach
  });
  it("under the pointer beats a tie, and the smallest zone under it wins", () => {
    const nested = [{ id: "row", rect: box(0, 0, 500, 500) }, ...zones];
    expect(nearestTarget(nested, 150, 150)).toBe("a");
    expect(nearestTarget(nested, 250, 150)).toBe("row");
  });
  it("illegal targets never win: only the zones given are considered", () => {
    expect(nearestTarget([zones[1]!], 130, 150)).toBeNull();
    expect(nearestTarget([], 150, 150)).toBeNull();
  });
});
