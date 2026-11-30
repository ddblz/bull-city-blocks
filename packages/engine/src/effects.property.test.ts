import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { apply, arena, game, giveSet, place } from "./test-content";
import { legalMoves } from "./turn";
import type { GameState, Move, PlayerState } from "./types";
import { isComplete, setCards } from "./util";

/**
 * Targeted property tests for card effects (SPEC §4.5). Each property builds a random table that
 * holds one specific card, plays one of its legal moves, and asserts the exact change: which cards
 * moved, what is owed, and that nothing else changed. (The invariant suite checks structure only.)
 */

const RUNS = 150;
type PlayAction = Extract<Move, { type: "playAction" }>;

const durhamProperties = Object.keys(game(2).cards).filter(
  (id) => game(2).cards[id]?.kind === "property" && id.endsWith(":1:1"),
);
const LANDMARKS = ["carolina-theatre:1:1", "museum-of-life-and-science:1:1", "golden-belt:1:1"];
const ICONS = ["dpac:1:1", "dbap:1:1", "duke-chapel:1:1"];

/** Who owns each property: 0 nobody, 1 the attacker ("me"), 2 the target ("them"). */
const owners = fc.array(fc.constantFrom(0, 1, 2), {
  minLength: durhamProperties.length,
  maxLength: durhamProperties.length,
});
const upgrades = fc.array(fc.constantFrom(0, 1, 2), { minLength: 14, maxLength: 14 }); // none, landmark, both
const pick = fc.nat();

/** An empty table, then each property dealt into a per-district set of its owner. */
function table(n: number, hand: string[], deal: number[], ups: number[] = []) {
  const { s, me, them } = arena(n, hand);
  const sets: Record<string, string[]>[] = [{}, {}, {}];
  durhamProperties.forEach((id, i) => {
    const who = deal[i] ?? 0;
    if (who === 0) return;
    const district = (s.cards[id] as { district: string }).district;
    const mine = (sets[who] as Record<string, string[]>)[district] ?? [];
    mine.push(id);
    (sets[who] as Record<string, string[]>)[district] = mine;
  });
  const owner = [null, me, them];
  let k = 0;
  for (const who of [1, 2]) {
    const p = owner[who] as PlayerState;
    for (const [district, cards] of Object.entries(sets[who] as Record<string, string[]>)) {
      giveSet(s, p, district, cards);
      const set = p.tableau[p.tableau.length - 1];
      const complete = cards.length >= (s.districts[district]?.setSize ?? Infinity);
      const up = ups[k++ % 14] ?? 0;
      if (set && complete && up > 0) {
        place(s, [LANDMARKS[k % 3] as string], []);
        set.landmark = LANDMARKS[k % 3] as string;
        if (up === 2) {
          place(s, [ICONS[k % 3] as string], []);
          set.icon = ICONS[k % 3] as string;
        }
      }
    }
  }
  return { s, me, them };
}

/** A steal can complete a third district, which ends the game: keep both players away from that. */
const notNearWin = (s: GameState, ...ps: PlayerState[]) =>
  ps.every(
    (p) => new Set(p.tableau.filter((t) => isComplete(s, t)).map((t) => t.district)).size < 2,
  );
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const held = (p: PlayerState) => p.tableau.flatMap(setCards).sort();
const player = (s: GameState, id: string) => s.players.find((p) => p.id === id) as PlayerState;
const actionMoves = (s: GameState, id: string, card: string) =>
  legalMoves(s, id).filter((m): m is PlayAction => m.type === "playAction" && m.card === card);
/** Cards the attacker can't be hurt by: plenty of cash, so a debt is never paid automatically. */
const cash = (s: GameState, p: PlayerState) => place(s, ["cash-10:1:1", "cash-5:1:1"], p.bank);

/** What every played action does besides its effect: the card is discarded and plays are spent. */
function expectSpent(before: GameState, after: GameState, me: string, card: string, plays: number) {
  expect(player(after, me).hand).toEqual(player(before, me).hand.filter((c) => c !== card));
  expect(after.discard).toEqual([...before.discard, card]);
  expect(after.playsRemaining).toBe(before.playsRemaining - plays);
}

describe("card effects (property-based, §4.5)", () => {
  it("§4.5 Buyout moves exactly the chosen property and queues a debt of its value", () => {
    let applied = 0;
    fc.assert(
      fc.property(owners, pick, (deal, i) => {
        const { s, me, them } = table(3, ["buyout:1:1"], deal);
        cash(s, me);
        const moves = actionMoves(s, me.id, "buyout:1:1");
        fc.pre(moves.length > 0 && notNearWin(s, me, them));
        applied++;
        const move = moves[i % moves.length] as PlayAction;
        const before = copy(s);
        const { state } = apply(s, move);
        const take = move.take as string;
        expect(held(player(state, me.id))).toEqual([...held(player(before, me.id)), take].sort());
        expect(held(player(state, them.id))).toEqual(
          held(player(before, them.id)).filter((c) => c !== take),
        );
        expect(player(state, me.id).bank).toEqual(player(before, me.id).bank);
        expect(player(state, them.id).bank).toEqual(player(before, them.id).bank);
        expect(state.pending).toEqual([
          { type: "debt", debtor: me.id, creditor: them.id, amount: s.cards[take]?.value },
        ]);
        expectSpent(before, state, me.id, "buyout:1:1", 1);
      }),
      { numRuns: RUNS },
    );
    expect(applied).toBeGreaterThan(RUNS / 2);
  });

  it("§4.5 Swap Meet exchanges exactly one property each way and queues no debt", () => {
    let applied = 0;
    fc.assert(
      fc.property(owners, pick, (deal, i) => {
        const { s, me, them } = table(3, ["swap-meet:1:1"], deal);
        const moves = actionMoves(s, me.id, "swap-meet:1:1");
        fc.pre(moves.length > 0 && notNearWin(s, me, them));
        applied++;
        const move = moves[i % moves.length] as PlayAction;
        const before = copy(s);
        const { state } = apply(s, move);
        const [take, give] = [move.take as string, move.give as string];
        expect(held(player(state, me.id))).toEqual(
          [...held(player(before, me.id)).filter((c) => c !== give), take].sort(),
        );
        expect(held(player(state, them.id))).toEqual(
          [...held(player(before, them.id)).filter((c) => c !== take), give].sort(),
        );
        expect(state.pending).toEqual([]);
        expectSpent(before, state, me.id, "swap-meet:1:1", 1);
      }),
      { numRuns: RUNS },
    );
    expect(applied).toBeGreaterThan(RUNS / 2);
  });

  it("§4.5 Hostile Takeover moves a whole complete district with its upgrades, for 2 plays", () => {
    let applied = 0;
    fc.assert(
      fc.property(owners, upgrades, pick, (deal, ups, i) => {
        const { s, me, them } = table(3, ["hostile-takeover:1:1"], deal, ups);
        const moves = actionMoves(s, me.id, "hostile-takeover:1:1");
        fc.pre(moves.length > 0 && notNearWin(s, me, them));
        applied++;
        const move = moves[i % moves.length] as PlayAction;
        const before = copy(s);
        const taken = player(before, them.id).tableau.find(
          (t) =>
            t.district === move.district &&
            t.cards.length >= (s.districts[t.district]?.setSize ?? 99),
        );
        const { state } = apply(s, move);
        const movedCards = setCards(taken as NonNullable<typeof taken>);
        expect(held(player(state, me.id))).toEqual(
          [...held(player(before, me.id)), ...movedCards].sort(),
        );
        expect(held(player(state, them.id))).toEqual(
          held(player(before, them.id)).filter((c) => !movedCards.includes(c)),
        );
        expect(player(state, me.id).tableau).toContainEqual(taken);
        expect(player(state, me.id).bank).toEqual(player(before, me.id).bank);
        expect(player(state, them.id).bank).toEqual(player(before, them.id).bank);
        expect(state.pending).toEqual([]);
        expectSpent(before, state, me.id, "hostile-takeover:1:1", 2);
      }),
      { numRuns: RUNS },
    );
    expect(applied).toBeGreaterThan(RUNS / 2);
  });

  it("§4.5 Assessment charges 1 per property the target owns, up to the cap", () => {
    fc.assert(
      fc.property(owners, (deal) => {
        const { s, me, them } = table(3, ["assessment:1:1"], deal);
        fc.pre(notNearWin(s, me, them));
        cash(s, them);
        const before = copy(s);
        const owned = player(before, them.id).tableau.reduce((n, t) => n + t.cards.length, 0);
        const { state } = apply(s, {
          type: "playAction",
          player: me.id,
          card: "assessment:1:1",
          target: them.id,
        });
        const owed = Math.min(owned, s.rules.actions.assessment.cap);
        expect(state.pending).toEqual(
          owed > 0 ? [{ type: "debt", debtor: them.id, creditor: me.id, amount: owed }] : [],
        );
        expect(held(player(state, them.id))).toEqual(held(player(before, them.id)));
        expect(held(player(state, me.id))).toEqual(held(player(before, me.id)));
        expectSpent(before, state, me.id, "assessment:1:1", 1);
      }),
      { numRuns: RUNS },
    );
  });

  it("§4.5 Food Truck Rodeo takes exactly 2 from every other player and nothing else", () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 4 }), (n) => {
        const { s, me } = arena(n, ["food-truck-rodeo:1:1"]);
        const others = s.players.filter((p) => p.id !== me.id);
        others.forEach((p, k) => {
          place(s, [`cash-2:1:${2 * k + 1}`, `cash-2:1:${2 * k + 2}`], p.bank); // $4: a real choice
        });
        const before = copy(s);
        let state = apply(s, {
          type: "playAction",
          player: me.id,
          card: "food-truck-rodeo:1:1",
        }).state;
        for (let guard = 0; state.pending.length > 0 && guard < 20; guard++) {
          const debt = state.pending[0];
          expect(debt).toMatchObject({ type: "debt", creditor: me.id, amount: 2 });
          const debtor = (debt as { debtor: string }).debtor;
          state = apply(state, {
            type: "pay",
            player: debtor,
            cards: [player(state, debtor).bank[0] as string],
          }).state;
        }
        expect(state.pending).toEqual([]);
        expect(player(state, me.id).bank).toHaveLength(n - 1);
        for (const p of others) {
          expect(player(state, p.id).bank).toHaveLength(1);
          expect(player(state, p.id).tableau).toEqual(player(before, p.id).tableau);
        }
        expectSpent(before, state, me.id, "food-truck-rodeo:1:1", 1);
      }),
      { numRuns: RUNS },
    );
  });
});
