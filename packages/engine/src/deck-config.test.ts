import { describe, expect, it } from "vitest";
import cheapTakeover from "../../../rulesets/__fixtures__/cheap-takeover.json" with {
  type: "json",
};
import dukeRent from "../../../rulesets/__fixtures__/duke-rent.json" with { type: "json" };
import fewerWalkOffs from "../../../rulesets/__fixtures__/fewer-walk-offs.json" with {
  type: "json",
};
import wildRent5 from "../../../rulesets/wild-rent-5.json" with { type: "json" };
import { buildDeck, createGame } from "./create-game";
import { applyDeckConfig } from "./deck-config";
import { loadRuleset } from "./ruleset";
import { baseJson, baseRules, durhamContent } from "./test-content";
import { applyMove } from "./turn";
import type { GameState } from "./types";

const content = durhamContent();
const players = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

/** Loads `base` plus an inline variant with these overrides, then creates a game. */
function setup(overrides: Record<string, unknown>, n = 4) {
  return createFrom("v", n, { id: "v", extends: "base", description: "", overrides });
}
const game = (result: ReturnType<typeof setup>): GameState => {
  if (!result.ok) throw new Error(result.error);
  return result.value;
};
/** The starting player's first draw (§3.2 step 1), which the golden values below include. */
const drawn = (s: GameState): GameState => {
  const r = applyMove(s, { type: "draw", player: s.currentPlayer });
  if (!r.ok) throw new Error(r.error);
  return r.value.state;
};
const instancesOf = (s: GameState, cardId: string) =>
  Object.values(s.cards).filter((c) => c.id === cardId);

describe("§5 deck overrides", () => {
  it("base produces exactly today's SPEC §4 deck: same instance ids and same shuffle", () => {
    const four = drawn(game(createGame(baseRules(), content, players(4), "golden")));
    expect(Object.keys(four.cards)).toEqual(Object.keys(buildDeck(content, 1)));
    // Re-recorded for #160 (155-card deck): adding 16 upgrades changes the shuffle for this seed.
    // The starting player is p1 and draws 2, so p1's hand has 7 cards.
    expect(four.deck[0]).toBe("ninth-st:1:1");
    expect(four.players[2]?.hand.slice(-2)).toEqual([
      "cash-3:1:1",
      "rent-old-west-durham-walltown:1:2",
    ]);
    expect(four.players[0]?.hand).toEqual([
      "walk-off-win:1:8",
      "angier-ave:1:1",
      "bull-city-wild:1:1",
      "cash-5:1:2",
      "walk-off-win:1:6",
      "wild-trinity-park-forest-hills:1:1",
      "cash-1:1:7",
    ]);
    expect(four.currentPlayer).toBe("p1");
    const eight = drawn(game(createGame(baseRules(), content, players(8), "golden")));
    expect(Object.keys(eight.cards)).toHaveLength(310);
    expect(eight.deck[0]).toBe("rent-hike:1:1");
    expect(eight.players[5]?.hand.slice(-2)).toEqual(["cash-3:1:3", "erwin-mill:2:1"]);
    expect(eight.currentPlayer).toBe("p4");
  });

  it.each([
    [4, 152, 6],
    [8, 304, 12],
  ])(
    "counts: fewer-walk-offs at %i players has %i cards, %i Walk-Off Wins",
    (n, size, walkOffs) => {
      const s = game(createFrom("fewer-walk-offs", n, fewerWalkOffs));
      expect(Object.keys(s.cards)).toHaveLength(size);
      expect(instancesOf(s, "walk-off-win")).toHaveLength(walkOffs);
    },
  );

  it("counts: appeal 0 removes every Appeal", () => {
    const s = game(setup({ "deck.counts.appeal": 0 }, 8));
    expect(instancesOf(s, "appeal")).toHaveLength(0);
    expect(Object.keys(s.cards)).toHaveLength(310 - 8);
  });

  it.each([4, 8])("values: cheap-takeover at %i players revalues every Hostile Takeover", (n) => {
    const s = game(createFrom("cheap-takeover", n, cheapTakeover));
    expect(instancesOf(s, "hostile-takeover").map((c) => c.value)).toEqual(
      Array(n <= 5 ? 2 : 4).fill(4),
    );
  });

  it("values: applies to property cards too", () => {
    const s = game(setup({ "deck.values.ninth-st": 3 }, 8));
    expect(instancesOf(s, "ninth-st").map((c) => c.value)).toEqual([3, 3]);
    expect(instancesOf(s, "hillsborough-rd").map((c) => c.value)).toEqual([1, 1]);
  });

  it.each([4, 8])("rent: duke-rent at %i players replaces the Duke ladder only", (n) => {
    const s = game(createFrom("duke-rent", n, dukeRent));
    expect(s.districts.duke?.rent).toEqual([3, 5, 9]);
    expect(s.districts.downtown?.rent).toEqual([2, 4, 7]);
  });

  it.each([
    ["unknown card in counts", { "deck.counts.joker": 1 }, '"joker"'],
    ["unknown card in values", { "deck.values.joker": 1 }, '"joker"'],
    ["unknown district in rent", { "deck.rent.chapel-hill": [1, 2] }, '"chapel-hill"'],
    ["property card in counts", { "deck.counts.ninth-st": 2 }, '"ninth-st"'],
    ["negative count", { "deck.counts.walk-off-win": -1 }, "walk-off-win"],
    ["rent ladder of the wrong length", { "deck.rent.duke": [3, 5] }, '"duke"'],
  ])("%s is an error result naming the id", (_name, overrides, id) => {
    const result = setup(overrides);
    expect(result.ok).toBe(false);
    expect(result.ok ? "" : result.error).toContain(id);
  });

  it("does not mutate the content", () => {
    const before = JSON.stringify(content);
    const rules = loadRuleset("cheap-takeover", [baseJson, cheapTakeover]);
    if (rules.ok) applyDeckConfig(content, rules.value);
    expect(JSON.stringify(content)).toBe(before);
  });
});

function createFrom(id: string, n: number, file: unknown) {
  const rules = loadRuleset(id, [baseJson, file]);
  if (!rules.ok) return rules;
  return createGame(rules.value, content, players(n), "seed");
}

describe("wild-rent-5 variant", () => {
  const variant = createFrom("wild-rent-5", 4, wildRent5);

  it("§5 wild-rent-5 gives 5 Wild Rent cards per copy", () => {
    const s = game(variant);
    expect(instancesOf(s, "wild-rent")).toHaveLength(5);
    expect(Object.keys(s.cards)).toHaveLength(157); // base 155 + 2
  });

  it("§5 wild-rent-5 at 8 players has 10 Wild Rent cards in 314", () => {
    const s = game(createFrom("wild-rent-5", 8, wildRent5));
    expect(instancesOf(s, "wild-rent")).toHaveLength(10);
    expect(Object.keys(s.cards)).toHaveLength(314);
  });

  it("§5 wild-rent-5 leaves the Wild Rent value at 3", () => {
    const ruleset = loadRuleset("wild-rent-5", [baseJson, wildRent5]);
    if (!ruleset.ok) throw new Error(ruleset.error);
    expect(ruleset.value.deck.values).toEqual({});
  });
});
