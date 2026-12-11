import { DEFAULT_RULESET } from "@bull-city-blocks/room";
import { expect, it } from "vitest";
import { isRecommended, PRESET_GROUPS, PRESETS } from "./presets";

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
