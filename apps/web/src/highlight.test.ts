import { describe, expect, it } from "vitest";
import { outcomeWords, stepOf, stepWords, whyNot } from "./highlight";
import { setOf, table } from "./test-dom";

const { view } = table(({ me, p2, take }) => {
  me.hand = take(["swap-meet:1:1"]);
  p2.tableau = [
    setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"])),
    setOf("duke", take(["erwin-rd:1:1"])),
  ];
});

describe("highlight language (#151)", () => {
  it("says the outcome in words", () => {
    expect(outcomeWords("take", "erwin-rd:1:1", view)).toMatch(/^Take .*\(\$\d+\)$/);
    expect(outcomeWords("give", "erwin-rd:1:1", view)).toMatch(/^Give /);
  });

  it("gives a reason for what can't be picked", () => {
    expect(whyNot("take", "lawson-st:1:1", view)).toBe("Complete: can't be taken");
    expect(whyNot("give", "lawson-st:1:1", view)).toBe("Complete: can't be given");
  });

  it("swap meet step order: take is step 1 of 2, give is step 2 of 2", () => {
    expect(stepOf("take", ["take", "give"])).toEqual({ n: 1, of: 2 });
    expect(stepOf("give", ["take", "give"])).toEqual({ n: 2, of: 2 });
    expect(stepOf("take", ["take"])).toBeNull();
    expect(stepWords("take", 1, 2)).toBe("Step 1 of 2: pick a property to take");
    expect(stepWords("give", 2, 2)).toBe("Step 2 of 2: pick one of yours to give");
  });
});
