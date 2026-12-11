import {
  applyMove,
  createGame,
  type GameState,
  legalMoves,
  loadRuleset,
  parseContent,
  type RngState,
  randomInt,
  seedRng,
  viewFor,
} from "@bull-city-blocks/engine";
import { describe, expect, it } from "vitest";
import durham from "../../../content/durham.json" with { type: "json" };
import base from "../../../rulesets/base.json" with { type: "json" };
import { started } from "./__fixtures__/started";
import { nextStep } from "./choice-flows";
import { dropTargets, resolveDrop, setId, targetsOf } from "./drop-targets";
import { groupMoves } from "./move-groups";
import { setOf, table } from "./test-dom";
import type { Move } from "./types";

/** p1's moves for one card, as the table collects them for a drag. */
const movesFor = (moves: Move[], card: string) => {
  const g = groupMoves(moves);
  return [...(g.flows[card] ?? []), ...(g.hand[card]?.play ? [g.hand[card].play as Move] : [])];
};

const opponents = ({ p2, p3, take }: Parameters<Parameters<typeof table>[0]>[0]) => {
  p2.tableau = [
    setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"])),
    setOf("duke", take(["erwin-rd:1:1"])),
  ];
  p3.tableau = [setOf("transit", take(["durham-station:1:1", "godurham:1:1"]))];
};

describe("resolveDrop (#119)", () => {
  it("Buyout: an incomplete set is a target and plays; a complete set is not a target", () => {
    const { view, moves } = table((x) => {
      x.me.hand = x.take(["buyout:1:1"]);
      opponents(x);
    });
    const buyout = movesFor(moves, "buyout:1:1");
    const targets = dropTargets(buyout, view);
    expect(targets.has(setId("p2", "erwin-rd:1:1"))).toBe(true);
    expect(targets.has(setId("p2", "fayetteville-st:1:1"))).toBe(false);
    expect(resolveDrop(buyout, view, setId("p2", "fayetteville-st:1:1")).kind).toBe("none");
    expect(resolveDrop(buyout, view, setId("p2", "erwin-rd:1:1"))).toEqual({
      kind: "done",
      move: {
        type: "playAction",
        player: "p1",
        card: "buyout:1:1",
        target: "p2",
        take: "erwin-rd:1:1",
      },
    });
    // A set of two cards still asks which one.
    expect(resolveDrop(buyout, view, setId("p3", "durham-station:1:1"))).toMatchObject({
      kind: "choose",
      field: "take",
    });
  });

  it("Hostile Takeover on a complete set plays", () => {
    const { view, moves } = table((x) => {
      x.me.hand = x.take(["hostile-takeover:1:1"]);
      opponents(x);
    });
    const step = resolveDrop(
      movesFor(moves, "hostile-takeover:1:1"),
      view,
      setId("p2", "fayetteville-st:1:1"),
    );
    expect(step).toMatchObject({ kind: "done", move: { target: "p2", district: "hayti" } });
  });

  it("Assessment on a nameplate plays", () => {
    const { view, moves } = table((x) => {
      x.me.hand = x.take(["assessment:1:1"]);
      opponents(x);
    });
    const step = resolveDrop(movesFor(moves, "assessment:1:1"), view, "player:p3");
    expect(step).toMatchObject({ kind: "done", move: { type: "playAction", target: "p3" } });
  });

  it("a Landmark on your complete district plays", () => {
    const { view, moves } = table(({ me, take }) => {
      me.tableau = [
        setOf("hayti", take(["fayetteville-st:1:1", "lawson-st:1:1", "alston-ave:1:1"])),
      ];
      me.hand = take(["carolina-theatre:1:1"]);
    });
    const step = resolveDrop(
      movesFor(moves, "carolina-theatre:1:1"),
      view,
      setId("p1", "fayetteville-st:1:1"),
    );
    expect(step).toMatchObject({ kind: "done", move: { type: "playUpgrade", district: "hayti" } });
  });

  it("a property on your area, and a no-target action on the play area", () => {
    const { view, moves } = table(({ me, take }) => {
      me.hand = take(["erwin-rd:1:1", "walk-off-win:1:1"]);
    });
    expect(resolveDrop(movesFor(moves, "erwin-rd:1:1"), view, "area:mine")).toMatchObject({
      kind: "done",
      move: { type: "playProperty", card: "erwin-rd:1:1" },
    });
    expect(resolveDrop(movesFor(moves, "walk-off-win:1:1"), view, "area:play")).toMatchObject({
      kind: "done",
      move: { type: "playAction", card: "walk-off-win:1:1" },
    });
  });

  it("§4.6 a colour rent can be dropped in the middle (#235)", () => {
    const { view, moves } = table((x) => {
      x.me.hand = x.take(["rent-brightleaf-american-tobacco:1:1"]);
      x.me.tableau = [setOf("brightleaf", x.take(["main-st:1:1"]))];
      opponents(x);
    });
    const rents = movesFor(moves, "rent-brightleaf-american-tobacco:1:1");
    expect(rents.length).toBeGreaterThan(0);
    for (const m of rents) expect(targetsOf(m, view)).toContain("area:play");
    expect(resolveDrop(rents, view, "area:play")).toMatchObject({ kind: "done" });
  });

  it("§4.6 a rent with no legal set has no drop target (#235)", () => {
    const { view, moves } = table((x) => {
      x.me.hand = x.take(["rent-brightleaf-american-tobacco:1:1"]);
      opponents(x);
    });
    const rents = movesFor(moves, "rent-brightleaf-american-tobacco:1:1");
    expect(dropTargets(rents, view).has("area:play")).toBe(false);
  });

  it("§4.6 Wild Rent still asks for the player (#235)", () => {
    const { view, moves } = table((x) => {
      x.me.hand = x.take(["wild-rent:1:1"]);
      x.me.tableau = [setOf("brightleaf", x.take(["main-st:1:1"]))];
      opponents(x);
    });
    expect(resolveDrop(movesFor(moves, "wild-rent:1:1"), view, "area:play")).toMatchObject({
      kind: "choose",
    });
  });

  it("every action move has area:play as a target (#197)", () => {
    const { view, moves } = table((x) => {
      x.me.hand = x.take([
        "buyout:1:1",
        "swap-meet:1:1",
        "hostile-takeover:1:1",
        "walk-off-win:1:1",
      ]);
      x.me.tableau = [setOf("brightleaf", x.take(["main-st:1:1"]))];
      opponents(x);
    });
    const actions = moves.filter((m) => m.type === "playAction");
    expect(actions.length).toBeGreaterThan(0);
    for (const m of actions) expect(targetsOf(m, view)).toContain("area:play");
  });

  it("resolveDrop on area:play of a targeted action asks for the target (#197)", () => {
    const { view, moves } = table((x) => {
      x.me.hand = x.take(["hostile-takeover:1:1"]);
      opponents(x);
      x.p3.tableau = [setOf("old-west-durham", x.take(["ninth-st:1:1", "hillsborough-rd:1:1"]))];
    });
    expect(resolveDrop(movesFor(moves, "hostile-takeover:1:1"), view, "area:play")).toMatchObject({
      kind: "choose",
    });
  });

  it("direct set drop unchanged (#197)", () => {
    const { view, moves } = table((x) => {
      x.me.hand = x.take(["buyout:1:1"]);
      opponents(x);
    });
    expect(
      resolveDrop(movesFor(moves, "buyout:1:1"), view, setId("p2", "erwin-rd:1:1")),
    ).toMatchObject({ kind: "done", move: { type: "playAction", take: "erwin-rd:1:1" } });
  });

  it("cancel: the felt, the hand and the wrong place are not targets", () => {
    const { view, moves } = table(({ me, take }) => {
      me.hand = take(["erwin-rd:1:1"]);
    });
    const property = movesFor(moves, "erwin-rd:1:1");
    for (const id of ["area:play", "hand", "", "player:p2"])
      expect(resolveDrop(property, view, id)).toEqual({ kind: "none" });
  });

  it("Swap Meet on a set asks for the card to give", () => {
    const { view, moves } = table((x) => {
      x.me.hand = x.take(["swap-meet:1:1"]);
      x.me.tableau = [
        setOf("brightleaf", x.take(["main-st:1:1"])),
        setOf("rtp", x.take(["research-triangle-park:1:1"])),
      ];
      opponents(x);
    });
    expect(
      resolveDrop(movesFor(moves, "swap-meet:1:1"), view, setId("p2", "erwin-rd:1:1")),
    ).toMatchObject({ kind: "choose", field: "give" });
  });
});

const content = (() => {
  const parsed = parseContent(durham);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
})();

describe("every move completed by a drop is legal (#119)", () => {
  it("holds over seeded games, every card, every target, every answer", () => {
    const rules = loadRuleset("base", [base]);
    if (!rules.ok) throw new Error(rules.error);
    let checked = 0;
    for (const seed of ["drag-1", "drag-2", "drag-3", "drag-4"]) {
      const created = started(createGame(rules.value, content, ["p1", "p2", "p3"], seed));
      if (!created.ok) throw new Error(created.error);
      let state: GameState = created.value;
      let rng: RngState = seedRng(seed);
      for (let n = 0; n < 150; n++) {
        const player = state.currentPlayer;
        const legal = legalMoves(state, player);
        const view = viewFor(state, player);
        const keys = new Set(legal.map((m) => JSON.stringify(m)));
        for (const card of state.players.find((p) => p.id === player)?.hand ?? []) {
          const mine = movesFor(legal, card);
          for (const target of dropTargets(mine, view)) {
            // Answer any question with each option in turn: every path ends on a legal move.
            const walk = (candidates: Move[], picked: Record<string, string | null>) => {
              const step = nextStep(candidates, picked);
              if (step.kind === "done") {
                expect(keys.has(JSON.stringify(step.move))).toBe(true);
                checked++;
              } else if (step.kind === "choose")
                for (const o of step.options) walk(candidates, { ...picked, [step.field]: o });
            };
            const first = resolveDrop(mine, view, target);
            expect(first.kind).not.toBe("none");
            walk(
              mine.filter((m) => dropTargets([m], view).has(target)),
              {},
            );
          }
        }
        const pick = randomInt(rng, legal.length);
        rng = pick.rng;
        const move = legal[pick.value];
        if (!move) break;
        const next = applyMove(state, move);
        if (!next.ok) throw new Error(next.error);
        state = next.value.state;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it("§ every playable card move has a tap path and a keyboard path, and a drag path (#121)", () => {
    const rules = loadRuleset("base", [base]);
    if (!rules.ok) throw new Error(rules.error);
    let checked = 0;
    for (const seed of ["path-1", "path-2", "path-3"]) {
      const created = started(createGame(rules.value, content, ["p1", "p2", "p3"], seed));
      if (!created.ok) throw new Error(created.error);
      let state: GameState = created.value;
      let rng: RngState = seedRng(seed);
      for (let n = 0; n < 120; n++) {
        const player = state.currentPlayer;
        const legal = legalMoves(state, player);
        const view = viewFor(state, player);
        const groups = groupMoves(legal);
        for (const m of legal) {
          if (
            !("card" in m) ||
            !["playProperty", "playAction", "playRent", "playUpgrade", "bank"].includes(m.type)
          )
            continue;
          const card = m.card as string;
          // Tap: the card's Play / Bank button, or its choice flow, reaches this move.
          const tap =
            groups.hand[card]?.play === m ||
            groups.hand[card]?.bank === m ||
            (groups.flows[card] ?? []).includes(m);
          // Keyboard and drag share one list of targets and one resolver.
          const targets = targetsOf(m, view);
          const drops = [
            ...(groups.flows[card] ?? []),
            ...(groups.hand[card]?.play ? [groups.hand[card].play as Move] : []),
            ...(groups.hand[card]?.bank ? [groups.hand[card].bank as Move] : []),
          ];
          const reach =
            targets.length > 0 && targets.every((t) => resolveDrop(drops, view, t).kind !== "none");
          expect(tap && reach).toBe(true);
          checked++;
        }
        const pick = randomInt(rng, legal.length);
        rng = pick.rng;
        const move = legal[pick.value];
        if (!move) break;
        const next = applyMove(state, move);
        if (!next.ok) throw new Error(next.error);
        state = next.value.state;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});
