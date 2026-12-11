import { DEFAULT_RULESET } from "@bull-city-blocks/room";
import { expect, it } from "vitest";
import { isRecommended, PRESET_GROUPS, PRESETS, presetFor } from "./presets";

it("default ruleset has a preset card (#218)", () => {
  expect(PRESETS.some((p) => p.id === DEFAULT_RULESET)).toBe(true);
  expect(isRecommended(DEFAULT_RULESET)).toBe(true);
});

it("the recommended card is first and Classic second, then the rest (#218)", () => {
  const first = PRESET_GROUPS[0]?.presets.map((p) => p.id);
  expect(first).toEqual([DEFAULT_RULESET, "base"]);
  const rest = PRESET_GROUPS[1]?.presets.map((p) => p.id) ?? [];
  expect(rest).not.toContain("base");
  expect(rest).not.toContain(DEFAULT_RULESET);
  expect([...(first ?? []), ...rest].sort()).toEqual(PRESETS.map((p) => p.id).sort());
});

it("old rooms keep a name for rulesets with no card (#233)", () => {
  expect(PRESETS.map((p) => p.id)).not.toContain("wild-rent-5");
  expect(PRESETS.map((p) => p.id)).not.toContain("upgrade-rent-up");
  expect(presetFor("wild-rent-5").name).toBe("Wild Rent 5");
  expect(presetFor("upgrade-rent-up").name).toBe("Pricier upgrades");
});
