import { describe, expect, it } from "vitest";
import { MIN_VISIBLE, rowFit } from "./row-fit";

describe("rowFit (#247)", () => {
  it("does not overlap when the sets fit", () => {
    expect(rowFit(4, 1000, 120, 8)).toEqual({ overlap: 0, scroll: false });
  });
  it("overlaps just enough to fit", () => {
    // 8 piles: 8 * 120 + 7 * 8 = 1016 in 800 -> (1016 - 800) / 7 = 30.86 -> 31
    expect(rowFit(8, 800, 120, 8)).toEqual({ overlap: 31, scroll: false });
  });
  it("keeps 44px of every pile visible, then scrolls", () => {
    const fit = rowFit(30, 390, 102, 4);
    expect(fit.overlap).toBe(102 - MIN_VISIBLE);
    expect(fit.scroll).toBe(true);
  });
  it("ignores an unmeasured row", () => {
    expect(rowFit(8, 0, 120, 8)).toEqual({ overlap: 0, scroll: false });
  });
});
