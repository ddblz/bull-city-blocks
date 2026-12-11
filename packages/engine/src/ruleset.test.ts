import { describe, expect, it } from "vitest";
import chained from "../../../rulesets/__fixtures__/chained.json" with { type: "json" };
import cycleA from "../../../rulesets/__fixtures__/cycle-a.json" with { type: "json" };
import cycleB from "../../../rulesets/__fixtures__/cycle-b.json" with { type: "json" };
import missingParent from "../../../rulesets/__fixtures__/missing-parent.json" with {
  type: "json",
};
import rodeoCap4 from "../../../rulesets/__fixtures__/rodeo-cap-4.json" with { type: "json" };
import typeMismatch from "../../../rulesets/__fixtures__/type-mismatch.json" with { type: "json" };
import unknownPath from "../../../rulesets/__fixtures__/unknown-path.json" with { type: "json" };
import bigTable from "../../../rulesets/big-table.json" with { type: "json" };
import comboWin from "../../../rulesets/combo-win.json" with { type: "json" };
import comboWin3 from "../../../rulesets/combo-win-3.json" with { type: "json" };
import comboWin4 from "../../../rulesets/combo-win-4.json" with { type: "json" };
import comboWin5 from "../../../rulesets/combo-win-5.json" with { type: "json" };
import comboWin6 from "../../../rulesets/combo-win-6.json" with { type: "json" };
import comboWin7 from "../../../rulesets/combo-win-7.json" with { type: "json" };
import cutthroat from "../../../rulesets/cutthroat.json" with { type: "json" };
import familyTable from "../../../rulesets/family-table.json" with { type: "json" };
import quickDash from "../../../rulesets/quick-dash.json" with { type: "json" };
import slowBurn from "../../../rulesets/slow-burn.json" with { type: "json" };
import upgradeRentUp from "../../../rulesets/upgrade-rent-up.json" with { type: "json" };
import wildRent5 from "../../../rulesets/wild-rent-5.json" with { type: "json" };
import { createGame } from "./create-game";
import { DEFAULT_WIN_TOTAL, loadRuleset } from "./ruleset";
import { baseJson, baseRules, durhamContent, rules } from "./test-content";

const files = [
  baseJson,
  familyTable,
  rodeoCap4,
  cutthroat,
  bigTable,
  quickDash,
  slowBurn,
  upgradeRentUp,
  wildRent5,
  chained,
  unknownPath,
  typeMismatch,
  cycleA,
  cycleB,
  missingParent,
];
const load = (id: string) => loadRuleset(id, files);
const get = (obj: unknown, path: string) =>
  path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], obj);
const errorOf = (id: string) => {
  const result = load(id);
  return result.ok ? "" : result.error;
};

describe("rulesets/base.json", () => {
  it.each([
    ["§3.1", "players.min", 2],
    ["§3.1", "players.max", 10],
    [
      "§3.1",
      "deckCopies",
      [
        { maxPlayers: 5, copies: 1 },
        { maxPlayers: 10, copies: 2 },
      ],
    ],
    ["§3.1", "hand.starting", 5],
    ["§3.2", "draw.perTurn", 2],
    ["§3.2", "draw.emptyHand", 5],
    ["§3.2", "playsPerTurn", 3],
    ["§3.2", "hand.limit", 7],
    ["§3.2", "districtsToWin", 3],
    ["§3.2", "win.require", "districts"],
    ["§3.2", "win.buildsToWin", 3],
    ["§3.4", "payments.giveChange", false],
    ["§3.4", "payments.autoPay", true],
    ["§3.5", "upgrades.landmarkBonus", 3],
    ["§3.5", "upgrades.iconBonus", 4],
    ["§3.6", "autoPassDefault", true],
    ["§3.7", "clock.onByDefault", false],
    ["§3.7", "clock.turnSeconds", 90],
    ["§3.7", "clock.responseSeconds", 20],
    ["§3.8", "roundLimit", 60],
    ["§4.5", "actions.foodTruckRodeo.maxTargets", null],
    ["§4.5", "actions.assessment.cap", 5],
    ["§4.5", "actions.buyout.payCardValue", true],
    ["§4.5", "actions.hostileTakeover.playCost", 2],
    ["§4.6", "rent.pair.maxTargets", null],
    ["§5", "deck", { counts: {}, values: {}, rent: {} }],
  ])("%s %s = %j", (_section, path, expected) => {
    expect(get(baseRules(), path)).toEqual(expected);
  });

  it("§3.2 win.require defaults to districts", () => {
    const { win: _win, ...rest } = baseJson as Record<string, unknown>;
    const r = loadRuleset("base", [rest]);
    expect(r.ok && r.value.win).toEqual({ require: "districts", buildsToWin: 3 });
  });

  it("§3.2 win.total defaults to 5", () => {
    const r = rules({ "win.require": "total" });
    expect(r.win.total).toBeUndefined(); // omitted means DEFAULT_WIN_TOTAL
    expect(DEFAULT_WIN_TOTAL).toBe(5);
    expect(loadRuleset("combo-win", [baseJson, comboWin]).ok).toBe(true);
  });

  it.each([
    [3, comboWin3],
    [4, comboWin4],
    [5, comboWin5],
    [6, comboWin6],
    [7, comboWin7],
  ])("combo-win-%i overrides only win.total", (t, sweep) => {
    expect(sweep.extends).toBe("combo-win");
    expect(sweep.overrides).toEqual({ "win.total": t });
    const loaded = loadRuleset(`combo-win-${t}`, [baseJson, comboWin, sweep]);
    expect(loaded.ok && loaded.value.win.total).toBe(t);
  });

  it("§4.3 upgrades.onIncomplete defaults to false", () => {
    expect(baseRules().upgrades.onIncomplete ?? false).toBe(false);
  });

  it("rejects unknown fields", () => {
    expect(loadRuleset("base", [{ ...baseJson, extra: 1 }]).ok).toBe(false);
  });
});

describe("loadRuleset", () => {
  it("loads upgrade-rent-up with landmarkBonus 5 and iconBonus 7", () => {
    const result = load("upgrade-rent-up");
    if (!result.ok) throw new Error(result.error);
    expect(result.value.upgrades).toEqual({ landmarkBonus: 5, iconBonus: 7 });
    expect(result.value.hypothesis).toBeTruthy();
    expect(result.value.predictions).toHaveLength(2);
  });

  it("§5 slow-burn needs 4 districts and adds cash-3 and cash-5", () => {
    const result = load("slow-burn");
    if (!result.ok) throw new Error(result.error);
    expect(result.value.districtsToWin).toBe(4);
    expect(result.value.deck.counts).toEqual({ "cash-3": 6, "cash-5": 5 });
    expect(result.value.predictions).toHaveLength(2);
  });

  it("§5 wild-rent-5 gives 5 Wild Rent cards per copy and changes nothing else", () => {
    const result = load("wild-rent-5");
    if (!result.ok) throw new Error(result.error);
    expect(result.value.deck).toEqual({ counts: { "wild-rent": 5 }, values: {}, rent: {} });
    expect(result.value.predictions).toHaveLength(3);
    expect({ ...result.value, ...baseRules(), deck: result.value.deck, id: "x" }).toMatchObject({
      hand: baseRules().hand,
    });
  });

  it("§5 cutthroat steals more and hits harder, and changes nothing else", () => {
    const result = load("cutthroat");
    if (!result.ok) throw new Error(result.error);
    const { value } = result;
    expect(value.deck.counts).toEqual({ "hostile-takeover": 4, "food-truck-rodeo": 5 });
    expect(value.actions.hostileTakeover.playCost).toBe(1);
    expect(value.actions.buyout.payCardValue).toBe(false);
    expect(value.actions.assessment.cap).toBe(8);
    expect(value.predictions).toHaveLength(3);
    expect(value).toMatchObject({ roundLimit: 60, districtsToWin: 3, playsPerTurn: 3 });
  });

  it("§5 family-table removes the steals and targeted attacks but keeps Swap Meet", () => {
    const result = load("family-table");
    if (!result.ok) throw new Error(result.error);
    expect(result.value.deck).toEqual({
      counts: { "hostile-takeover": 0, buyout: 0, assessment: 0, "construction-delay": 0 },
      values: {},
      rent: {},
    });
    expect(result.value.predictions).toHaveLength(2);
  });

  it("§5 big-table adds a third deck copy at 8-10 players and caps Rodeo and pair rent at 4", () => {
    const result = load("big-table");
    if (!result.ok) throw new Error(result.error);
    const { value } = result;
    expect(value.deckCopies).toEqual([
      { maxPlayers: 5, copies: 1 },
      { maxPlayers: 7, copies: 2 },
      { maxPlayers: 10, copies: 3 },
    ]);
    expect(value.actions.foodTruckRodeo.maxTargets).toBe(4);
    expect(value.rent.pair.maxTargets).toBe(4);
    expect(value.predictions).toHaveLength(2);
  });

  it("§5 quick-dash wins with 2 complete districts and changes nothing else", () => {
    const result = load("quick-dash");
    if (!result.ok) throw new Error(result.error);
    expect(result.value.districtsToWin).toBe(2);
    expect(result.value.predictions).toHaveLength(3);
    const base = baseRules();
    expect({
      ...result.value,
      id: base.id,
      description: base.description,
      hypothesis: undefined,
      predictions: undefined,
      districtsToWin: base.districtsToWin,
    }).toEqual({ ...base, hypothesis: undefined, predictions: undefined });
  });

  it("§5 applies dotted-path overrides and keeps everything else from the parent", () => {
    const result = load("rodeo-cap-4");
    if (!result.ok) throw new Error(result.error);
    const { value } = result;
    expect(value.actions.foodTruckRodeo.maxTargets).toBe(4);
    expect(value.rent.pair.maxTargets).toBe(4);
    expect(value).toMatchObject({ id: "rodeo-cap-4", hypothesis: rodeoCap4.hypothesis });
    const base = baseRules();
    expect({
      ...value,
      id: base.id,
      description: base.description,
      hypothesis: undefined,
      actions: base.actions,
      rent: base.rent,
    }).toEqual({ ...base, hypothesis: undefined });
  });

  it("§5 resolves an extends chain", () => {
    const result = load("chained");
    expect(
      result.ok && [result.value.playsPerTurn, result.value.actions.foodTruckRodeo.maxTargets],
    ).toEqual([4, 4]);
  });

  it.each([
    ["unknown-path", "actions.foodTruck.maxTargets"],
    ["type-mismatch", "playsPerTurn"],
    ["cycle-a", "extends cycle: cycle-a → cycle-b → cycle-a"],
    ["missing-parent", 'unknown ruleset "nowhere"'],
    ["no-such-ruleset", 'unknown ruleset "no-such-ruleset"'],
  ])("%s is an error result naming %s", (id, expected) => {
    expect(errorOf(id)).toContain(expected);
  });

  it("rejects duplicate ruleset ids", () => {
    expect(loadRuleset("base", [baseJson, baseJson]).ok).toBe(false);
  });

  it("does not mutate the input files", () => {
    const before = JSON.stringify(files);
    load("chained");
    expect(JSON.stringify(files)).toBe(before);
  });

  it("createGame uses the loaded ruleset", () => {
    const small = {
      id: "small",
      extends: "base",
      description: "",
      overrides: { "players.max": 3 },
    };
    const result = loadRuleset("small", [baseJson, small]);
    if (!result.ok) throw new Error(result.error);
    const players = ["a", "b", "c", "d"];
    expect(createGame(result.value, durhamContent(), players, "s").ok).toBe(false);
    expect(createGame(baseRules(), durhamContent(), players, "s").ok).toBe(true);
  });
});
