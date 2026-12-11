import { loadRuleset } from "@bull-city-blocks/engine";
import { describe, expect, it } from "vitest";
import base from "../../../rulesets/base.json" with { type: "json" };
import buildsWin from "../../../rulesets/builds-win.json" with { type: "json" };
import comboWin from "../../../rulesets/combo-win.json" with { type: "json" };
import { formFields } from "./config-form";
import { PRESETS, presetFor, UNLISTED } from "./presets";
import { changesFrom, gameSentence, victoryRow } from "./rules-summary";
import { TUNE } from "./tune";

const load = (id: string) => {
  const r = loadRuleset(id, [base, buildsWin]);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

describe("presets (#185)", () => {
  it("every registry ruleset has a preset or a name for old rooms", () => {
    // apps/worker/src/rulesets.ts bundles every file in rulesets/ (its own test checks that).
    const files = import.meta.glob("../../../rulesets/*.json", { eager: true, import: "default" });
    const ids = Object.values(files).map((r) => (r as { id: string }).id);
    expect([...PRESETS, ...UNLISTED].map((p) => p.id).sort()).toEqual(ids.sort());
  });

  it("a ruleset with no card still has a name", () => {
    expect(presetFor("mine").name).toBe("mine");
  });
});

describe("changesFrom (#185)", () => {
  it("differences from preset list each changed setting with its old value", () => {
    const rules = load("base");
    expect(changesFrom(rules, { "hand.limit": 9, "payments.giveChange": true })).toEqual([
      { path: "hand.limit", label: "Hand limit", was: "7", now: "9" },
      { path: "payments.giveChange", label: "Change is given", was: "no", now: "yes" },
    ]);
    expect(changesFrom(rules, { "rent.pair.maxTargets": 4 })[0]?.was).toBe("everyone");
    expect(changesFrom(rules, {})).toEqual([]);
  });
});

describe("tune controls (#185)", () => {
  it("tune control paths match the form fields", () => {
    const form = new Set(formFields(load("base")).map((f) => f.path));
    for (const c of TUNE) for (const p of c.paths) expect(form.has(p), p).toBe(true);
  });
});

describe("gameSentence (#185)", () => {
  it("base", () => {
    expect(gameSentence(load("base"), false)).toBe(
      "2 to 10 players. Draw 2, play up to 3, hand limit 7. The first to complete 3 districts wins. No clock.",
    );
  });
  it("builds win with the clock on", () => {
    expect(gameSentence(load("builds-win"), true)).toContain("The first to 3 builds on complete");
    expect(gameSentence(load("builds-win"), true)).toContain("90 s a turn.");
  });
});

describe("victory row (§3.2)", () => {
  const combo = () => {
    const r = loadRuleset("combo-win", [base, comboWin]);
    if (!r.ok) throw new Error(r.error);
    return r.value;
  };
  it("victory row shows the in-force total", () => {
    expect(victoryRow(combo(), 4).value).toBe(
      "The first to 7 in total complete districts and builds wins.",
    );
    expect(victoryRow(combo(), 8).value).toContain("5 in total");
    expect(victoryRow(combo()).value).toContain("7 in total (5 at 7 to 10 players)");
    expect(victoryRow(load("base")).value).toBe("The first to complete 3 districts wins.");
  });
});
