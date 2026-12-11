import { describe, expect, it } from "vitest";
import { MIN_VISIBLE, rowFit } from "./row-fit";

describe("rowFit (#247)", () => {
  it("does not overlap when the sets fit", () => {
    expect(rowFit(4, 1000, 120, 8)).toEqual({ overlap: 0 });
  });
  it("overlaps just enough to fit", () => {
    // 8 piles of 120 (1016 with gaps) in 800: no gaps once compressed, (960 - 800) / 7 = 22.9 -> 23
    expect(rowFit(8, 800, 120, 8)).toEqual({ overlap: 23 });
  });
  it("keeps 44px of every pile visible; the rest wrap onto another line", () => {
    expect(rowFit(30, 390, 102, 4)).toEqual({ overlap: 102 - MIN_VISIBLE });
  });
  it("ignores an unmeasured row", () => {
    expect(rowFit(8, 0, 120, 8)).toEqual({ overlap: 0 });
  });
});
