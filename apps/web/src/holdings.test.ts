import {
  createGame,
  type GameState,
  loadRuleset,
  parseContent,
  viewFor,
} from "@bull-city-blocks/engine";
import { describe, expect, it } from "vitest";
import durham from "../../../content/durham.json" with { type: "json" };
import base from "../../../rulesets/base.json" with { type: "json" };
import { started } from "./__fixtures__/started";
import { matching } from "./choice-flows";
import { holdingsOf, ownerOf, setCards } from "./holdings";
import type { Move, View } from "./types";

const content = (() => {
  const c = parseContent(durham);
  if (!c.ok) throw new Error(c.error);
  return c.value;
})();

/** p2 holds a complete Hayti (with a Landmark), an unfinished Duke, and $4 in the bank; p1 holds Walltown. */
function table(): View {
  const rules = loadRuleset("base", [base]);
  if (!rules.ok) throw new Error(rules.error);
  const g = started(createGame(rules.value, content, ["p1", "p2"], "holdings"));
  if (!g.ok) throw new Error(g.error);
  const s: GameState = structuredClone(g.value);
  for (const p of s.players) p.tableau = [];
  const [one, two] = s.players;
  if (!one || !two) throw new Error("no players");
  one.tableau = [{ district: "walltown", cards: ["onslow-st:1:1"] }];
  two.tableau = [
    {
      district: "hayti",
      cards: ["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"],
      landmark: "carolina-theatre:1:1",
    },
    { district: "duke", cards: ["erwin-rd:1:1"] },
  ];
  two.bank = ["cash-1:1:1", "cash-3:1:1"];
  return viewFor(s, "p1");
}

describe("what a player holds (#89)", () => {
  it("§4.5 lists each set with its progress, marking complete sets as untouchable by Buyout", () => {
    const { sets, bank, bankTotal } = holdingsOf(table(), "p2");
    expect(sets.map((s) => [s.name, s.label, s.full])).toEqual([
      ["Hayti", "FULL", true],
      ["Duke", "1/3", false],
    ]);
    expect(sets[0]?.cards).toEqual([
      "fayetteville-st:1:1",
      "lawson-st:1:1",
      "alston-ave:1:1",
      "carolina-theatre:1:1",
    ]);
    expect(bank).toEqual(["cash-1:1:1", "cash-3:1:1"]);
    expect(bankTotal).toBe(4);
  });

  it("an unknown player holds nothing", () => {
    expect(holdingsOf(table(), "p9")).toEqual({ sets: [], bank: [], bankTotal: 0 });
  });

  it("finds whose card it is, and which set or bank holds it", () => {
    const v = table();
    const erwin = ownerOf(v, "erwin-rd:1:1");
    expect(erwin).toMatchObject({
      player: "p2",
      bank: false,
      held: { name: "Duke", label: "1/3" },
    });
    expect(ownerOf(v, "carolina-theatre:1:1")).toMatchObject({ player: "p2" }); // an upgrade is in its set
    expect(ownerOf(v, "cash-3:1:1")).toEqual({ player: "p2", bank: true });
    expect(ownerOf(v, "onslow-st:1:1")).toMatchObject({ player: "p1" });
    expect(ownerOf(v, "ninth-st:1:1")).toBeNull(); // in the deck or a hidden hand
  });

  it("setCards puts a Landmark and Icon after the properties", () => {
    expect(setCards({ district: "duke", cards: ["a", "b"], landmark: "l", icon: "i" })).toEqual([
      "a",
      "b",
      "l",
      "i",
    ]);
  });

  it("§4.5 the popup shows only the players still in play once a target is picked", () => {
    const steals: Move[] = [
      { type: "playAction", player: "p1", card: "b", target: "p2", take: "x" },
      { type: "playAction", player: "p1", card: "b", target: "p3", take: "y" },
    ];
    const targets = (picked: Record<string, string>) =>
      matching(steals, picked).flatMap((m) =>
        m.type === "playAction" && m.target ? [m.target] : [],
      );
    expect(targets({})).toEqual(["p2", "p3"]);
    expect(targets({ target: "p3" })).toEqual(["p3"]);
  });
});
