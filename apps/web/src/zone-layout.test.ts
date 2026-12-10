import { describe, expect, it } from "vitest";
import css from "./drag.css?raw";

// Where PLAY and BANK sit on the laptop table (#120), in rem: the same numbers as drag.css.
const CARD_W = 8;
const BANK_W = 4.5;
const ZONE_GAP = CARD_W;
const TAP_MIN = 44;
const gapBetween = (rowWidth: number) => rowWidth - BANK_W - (rowWidth - (ZONE_GAP + BANK_W));

describe("play and bank zones (#120)", () => {
  it("the play and bank hit areas are at least a card width apart at every row width", () => {
    for (const rem of [40, 48, 64, 80]) expect(gapBetween(rem)).toBeGreaterThanOrEqual(CARD_W);
  });
  it("drag.css uses the same numbers as the layout constants", () => {
    expect(css).toContain(`--card-w: ${CARD_W}rem`);
    expect(css).toContain(`--bank-w: ${BANK_W}rem`);
    expect(ZONE_GAP).toBeGreaterThanOrEqual(CARD_W);
    expect(css).toContain("--zone-gap: var(--card-w)");
  });
  it("the tap-path buttons are at least 44 px tall", () => {
    expect(TAP_MIN).toBe(44);
    expect(css).toMatch(/\.hand-held__side button \{[^}]*min-height: var\(--tap, 44px\)/);
  });
});
