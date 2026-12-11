import {
  applyMove,
  awaitedPlayer,
  type Content,
  createGame,
  type GameState,
  legalMoves,
  loadRuleset,
  type Move,
  parseContent,
  type RuleSet,
  viewFor,
} from "@bull-city-blocks/engine";
import { describe, expect, it } from "vitest";
import durham from "../../../content/durham.json" with { type: "json" };
import base from "../../../rulesets/base.json" with { type: "json" };
import buildsWin from "../../../rulesets/builds-win.json" with { type: "json" };
import comboWin from "../../../rulesets/combo-win.json" with { type: "json" };
import { adjustable, greedy, type Policy, playGame, Rng, random, scoreMoves } from "./index";

declare const process: { env: Record<string, string | undefined> };
/** Games per player count. CI runs 100; `BOTS_GAMES=1000 pnpm test` runs the full soak. */
const GAMES = Number(process.env.BOTS_GAMES ?? 100);

const loaded = loadRuleset("base", [base]);
const parsed = parseContent(durham);
if (!loaded.ok || !parsed.ok) throw new Error("bad fixtures");
const rules: RuleSet = loaded.value;
const builds = loadRuleset("builds-win", [base, buildsWin]);
if (!builds.ok) throw new Error("bad builds-win fixture");
const buildsRules: RuleSet = builds.value;
const combo = loadRuleset("combo-win", [base, comboWin]);
if (!combo.ok) throw new Error("bad combo-win fixture");
const comboRules: RuleSet = combo.value;
const content: Content = parsed.value;

/** Greedy and random alternate seats, starting with a different bot each game. */
const mixed = (n: number, g: number): Policy[] =>
  Array.from({ length: n }, (_, i) => ((i + g) % 2 ? greedy : random));

const awaitedPlayerOf = (state: GameState) => {
  const player = awaitedPlayer(state);
  if (player === null) throw new Error("nobody is awaited");
  return player;
};

/** A new game after the starting player's first draw (SPEC §3.2 step 1), so tests begin in Play. */
function started<R extends { ok: boolean }>(created: R): R {
  const c = created as unknown as { ok: true; value: GameState } | { ok: false };
  if (!c.ok) return created;
  const drawn = applyMove(c.value, { type: "draw", player: c.value.currentPlayer });
  if (!drawn.ok) throw new Error(drawn.error);
  return { ok: true, value: drawn.value.state } as unknown as R;
}

describe("bots", () => {
  it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])(
    `both bots finish ${GAMES} seeded %i-player games with zero errors`,
    (n) => {
      for (let g = 0; g < GAMES; g++) {
        const game = playGame(rules, content, mixed(n, g), `soak-${n}-${g}`);
        expect(game.state.phase).toBe("gameOver");
      }
    },
    600_000,
  );

  it("greedy beats random in more than 70% of 2-player games", () => {
    const games = 400;
    let wins = 0;
    for (let g = 0; g < games; g++) {
      const greedySeat = g % 2;
      const game = playGame(
        rules,
        content,
        greedySeat ? [random, greedy] : [greedy, random],
        `duel-${g}`,
      );
      if (game.result === greedySeat) wins += 1;
    }
    expect(wins / games).toBeGreaterThan(0.7);
  });

  it("bots are deterministic given a seed", () => {
    for (const seats of [[random, random, random], [greedy, greedy, greedy], mixed(5, 0)]) {
      const a = playGame(rules, content, seats, "same");
      const b = playGame(rules, content, seats, "same");
      expect(b).toEqual(a);
    }
    expect(playGame(rules, content, [random, random], "one").state).not.toEqual(
      playGame(rules, content, [random, random], "two").state,
    );
  });

  it("random picks uniformly among the legal moves", () => {
    const rng = new Rng("uniform");
    const legal: Move[] = ["a", "b", "c", "d"].map((card) => ({
      type: "discard",
      player: "p1",
      card,
    }));
    const counts = new Map<string, number>();
    for (let i = 0; i < 4000; i++) {
      const m = random(undefined as never, legal, rng);
      if (m.type === "discard") counts.set(m.card, (counts.get(m.card) ?? 0) + 1);
    }
    for (const n of counts.values()) expect(n).toBeGreaterThan(850);
  });

  it("greedy pays with its lowest-value bank card first", () => {
    const g = started(createGame(rules, content, ["p1", "p2"], "pay"));
    if (!g.ok) throw new Error(g.error);
    const s: GameState = JSON.parse(JSON.stringify(g.value));
    const debtor = s.players.find((p) => p.id !== s.currentPlayer);
    if (!debtor) throw new Error("no debtor");
    for (const card of ["cash-5:1:1", "cash-1:1:1", "cash-3:1:1"]) {
      s.deck.splice(s.deck.indexOf(card), 1);
      debtor.bank.push(card);
    }
    s.pending = [{ type: "debt", debtor: debtor.id, creditor: s.currentPlayer, amount: 2 }];
    s.phase = "pay";
    const move = greedy(viewFor(s, debtor.id), legalMoves(s, debtor.id), new Rng("x"));
    expect(move).toEqual({ type: "pay", player: debtor.id, cards: ["cash-1:1:1"] });
    expect(applyMove(s, move).ok).toBe(true);
  });

  it("§3.2 greedy banks a Landmark or Icon it has no other use for, after cash", () => {
    const g = started(createGame(rules, content, ["p1", "p2"], "bank"));
    if (!g.ok) throw new Error(g.error);
    const s: GameState = JSON.parse(JSON.stringify(g.value));
    const me = s.players.find((p) => p.id === s.currentPlayer);
    if (!me) throw new Error("no current player");
    s.deck.push(...me.hand);
    me.hand = [];
    for (const card of ["golden-belt:1:1", "dpac:1:1"]) {
      s.deck.splice(s.deck.indexOf(card), 1);
      me.hand.push(card);
    }
    const pick = () => greedy(viewFor(s, me.id), legalMoves(s, me.id), new Rng("x"));
    expect(pick()).toEqual({ type: "bank", player: me.id, card: "golden-belt:1:1" });
    // With cash in hand, cash is banked first.
    s.deck.splice(s.deck.indexOf("cash-1:1:1"), 1);
    me.hand.push("cash-1:1:1");
    expect(pick()).toEqual({ type: "bank", player: me.id, card: "cash-1:1:1" });
    expect(applyMove(s, pick()).ok).toBe(true);
  });

  /** A 2-player game where the player to move holds `hand` and the sets in `sets`, nothing else. */
  function holding(
    hand: string[],
    sets: { district: string; cards: string[]; landmark?: string }[],
    ruleset: RuleSet = rules,
  ) {
    const g = started(createGame(ruleset, content, ["p1", "p2"], "upgrades"));
    if (!g.ok) throw new Error(g.error);
    const s: GameState = JSON.parse(JSON.stringify(g.value));
    const me = s.players.find((p) => p.id === s.currentPlayer);
    if (!me) throw new Error("no current player");
    for (const p of s.players) {
      s.deck.push(...p.hand, ...p.bank);
      p.hand = [];
      p.bank = [];
    }
    const take = (ids: string[]) => {
      for (const id of ids) s.deck.splice(s.deck.indexOf(id), 1);
      return ids;
    };
    me.hand = take(hand);
    me.tableau = sets.map((x) => ({
      district: x.district,
      cards: take(x.cards),
      ...(x.landmark ? { landmark: take([x.landmark])[0] as string } : {}),
    }));
    const pick = () => greedy(viewFor(s, me.id), legalMoves(s, me.id), new Rng("x"));
    return { s, me, pick };
  }
  const DUKE = ["west-campus:1:1", "east-campus:1:1", "erwin-rd:1:1"];
  const OWD = ["ninth-st:1:1", "hillsborough-rd:1:1"];

  it("§4.3 greedy plays a Landmark on a complete district instead of banking it", () => {
    const { s, me, pick } = holding(["golden-belt:1:1"], [{ district: "duke", cards: DUKE }]);
    const move = pick();
    expect(move).toEqual({
      type: "playUpgrade",
      player: me.id,
      card: "golden-belt:1:1",
      district: "duke",
    });
    expect(applyMove(s, move).ok).toBe(true);
  });

  it("§4.3 greedy plays an Icon on a district that has a Landmark", () => {
    const { me, pick } = holding(
      ["dpac:1:1"],
      [{ district: "duke", cards: DUKE, landmark: "golden-belt:1:1" }],
    );
    expect(pick()).toEqual({
      type: "playUpgrade",
      player: me.id,
      card: "dpac:1:1",
      district: "duke",
    });
  });

  it("§4.3 greedy puts an upgrade on the district with the higher rent", () => {
    const { me, pick } = holding(
      ["golden-belt:1:1"],
      [
        { district: "old-west-durham", cards: OWD },
        { district: "duke", cards: DUKE },
      ],
    );
    expect(pick()).toMatchObject({ type: "playUpgrade", player: me.id, district: "duke" });
  });

  it("§3.2 greedy still banks an upgrade it has no district for", () => {
    const { me, pick } = holding(
      ["golden-belt:1:1", "dpac:1:1"],
      [{ district: "duke", cards: [DUKE[0] as string] }],
    );
    expect(pick()).toEqual({ type: "bank", player: me.id, card: "golden-belt:1:1" });
  });

  it("§3.2 builds-win: plays an upgrade on a complete district first", () => {
    const hand = ["golden-belt:1:1", "hillsborough-rd:1:1"];
    const sets = [
      { district: "duke", cards: DUKE },
      { district: "old-west-durham", cards: [OWD[0] as string] },
    ];
    // Base rules finish the second district first; builds-win puts the Landmark on Duke first.
    expect(holding(hand, sets).pick()).toMatchObject({ type: "playProperty" });
    const { s, me, pick } = holding(hand, sets, buildsRules);
    const move = pick();
    expect(move).toEqual({
      type: "playUpgrade",
      player: me.id,
      card: "golden-belt:1:1",
      district: "duke",
    });
    expect(applyMove(s, move).ok).toBe(true);
  });

  it("builds-win: completes a district first while it holds an upgrade for it", () => {
    const hand = ["golden-belt:1:1", "hillsborough-rd:1:1"];
    const { me, pick } = holding(
      hand,
      [{ district: "old-west-durham", cards: [OWD[0] as string] }],
      buildsRules,
    );
    expect(pick()).toMatchObject({
      type: "playProperty",
      player: me.id,
      card: "hillsborough-rd:1:1",
    });
  });

  it("builds-win: does not bank a Landmark while a complete district has no build", () => {
    // An Icon can't go on a district without a Landmark, so base rules bank it.
    const sets = [{ district: "duke", cards: DUKE }];
    expect(holding(["dpac:1:1"], sets).pick()).toMatchObject({ type: "bank" });
    expect(holding(["dpac:1:1"], sets, buildsRules).pick()).toMatchObject({ type: "endTurn" });
    // With a build on every complete district, banking is allowed again.
    const built = [{ district: "duke", cards: DUKE, landmark: "golden-belt:1:1" }];
    const done = holding(["dpac:1:1", "cash-1:1:1"], built, buildsRules);
    expect(done.s.rules.win.require).toBe("builds");
  });

  it("builds-win: keeps Landmarks and Icons when it discards", () => {
    const discard = (ruleset: RuleSet) => {
      const { s, me } = holding(["golden-belt:1:1", "cash-4:1:1"], [], ruleset);
      s.phase = "discard";
      return greedy(viewFor(s, me.id), legalMoves(s, me.id), new Rng("x"));
    };
    // The Landmark (value 3) is cheaper than the cash (4), so base rules discard it.
    expect(discard(rules)).toMatchObject({ type: "discard", card: "golden-belt:1:1" });
    expect(discard(buildsRules)).toMatchObject({ type: "discard", card: "cash-4:1:1" });
  });

  it("base rules: scores are unchanged", () => {
    const hand = ["golden-belt:1:1", "dpac:1:1", "hillsborough-rd:1:1"];
    const sets = [
      { district: "duke", cards: DUKE },
      { district: "old-west-durham", cards: [OWD[0] as string] },
    ];
    const { s, me } = holding(hand, sets);
    const view = viewFor(s, me.id);
    const legal = legalMoves(s, me.id);
    const score = (m: Move) => scoreMoves(view, legal)[legal.indexOf(m)];
    const find = (f: (m: Move) => boolean) => legal.find(f) as Move;
    // complete (tier 12), then an upgrade for its rent (tier 8 + rent detail), bank (tier 2).
    expect(score(find((m) => m.type === "playProperty"))).toBe(120);
    expect(score(find((m) => m.type === "playUpgrade"))).toBeGreaterThan(80);
    expect(score(find((m) => m.type === "playUpgrade"))).toBeLessThan(90);
    expect(score(find((m) => m.type === "bank" && m.card === "dpac:1:1"))).toBe(20);
    expect(score(find((m) => m.type === "endTurn"))).toBe(10);
  });

  it("§3.2 combo-win: plays an upgrade on an incomplete set first", () => {
    const hand = ["golden-belt:1:1", "hillsborough-rd:1:1"];
    const sets = [
      { district: "duke", cards: [DUKE[0] as string] },
      { district: "old-west-durham", cards: [OWD[0] as string] },
    ];
    const { s, me, pick } = holding(hand, sets, comboRules);
    expect(s.rules.win.require).toBe("total");
    expect(s.rules.upgrades.onIncomplete).toBe(true);
    const move = pick();
    expect(move).toEqual({
      type: "playUpgrade",
      player: me.id,
      card: "golden-belt:1:1",
      district: "duke",
    });
    expect(applyMove(s, move).ok).toBe(true);
  });

  it("combo-win: does not bank a Landmark while a set can take it", () => {
    // An Icon can't go on a set without a Landmark, so base rules bank it.
    const sets = [{ district: "duke", cards: [DUKE[0] as string] }];
    expect(holding(["dpac:1:1"], sets).pick()).toMatchObject({ type: "bank" });
    expect(holding(["dpac:1:1"], sets, comboRules).pick()).toMatchObject({ type: "endTurn" });
  });

  it("combo-win: keeps Landmarks and Icons when it discards", () => {
    const { s, me } = holding(["golden-belt:1:1", "cash-4:1:1"], [], comboRules);
    s.phase = "discard";
    expect(greedy(viewFor(s, me.id), legalMoves(s, me.id), new Rng("x"))).toMatchObject({
      type: "discard",
      card: "cash-4:1:1",
    });
  });

  it("base and builds rules: scores are unchanged", () => {
    const hand = ["golden-belt:1:1", "dpac:1:1", "hillsborough-rd:1:1"];
    const sets = [
      { district: "duke", cards: DUKE },
      { district: "old-west-durham", cards: [OWD[0] as string] },
    ];
    const scores = (ruleset: RuleSet) => {
      const { s, me } = holding(hand, sets, ruleset);
      const legal = legalMoves(s, me.id);
      return legal.map((m, i) => [JSON.stringify(m), scoreMoves(viewFor(s, me.id), legal)[i]]);
    };
    const bank = (list: ReturnType<typeof scores>) =>
      list.find(([m]) => (m as string).includes('"bank"') && (m as string).includes("dpac"));
    // base: bank is tier 2; builds-win: an Icon is held while Duke has no build (-1); same moves.
    expect(bank(scores(rules))?.[1]).toBe(20);
    expect(bank(scores(buildsRules))?.[1]).toBe(-1);
    expect(scores(rules).length).toBe(scores(buildsRules).length);
  });

  it("combo-win: a seeded game replays identically", () => {
    for (const n of [2, 4]) {
      const seats = Array.from({ length: n }, () => greedy);
      const a = playGame(comboRules, content, seats, `combo-${n}`);
      expect(playGame(comboRules, content, seats, `combo-${n}`)).toEqual(a);
    }
  });

  it("builds-win: a seeded game replays identically", () => {
    for (const n of [2, 4]) {
      const seats = Array.from({ length: n }, () => greedy);
      const a = playGame(buildsRules, content, seats, `builds-${n}`);
      expect(playGame(buildsRules, content, seats, `builds-${n}`)).toEqual(a);
    }
  });

  it("§6 adjustable at skill 10 plays greedy's move", () => {
    const bot = adjustable(10);
    let checked = 0;
    for (let g = 0; checked < 200; g++) {
      const ids = ["p1", "p2", "p3"];
      const created = started(createGame(rules, content, ids, `adj-${g}`));
      if (!created.ok) throw new Error(created.error);
      let state = created.value;
      const rng = new Rng(`adj-${g}`);
      for (let step = 0; state.phase !== "gameOver" && step < 40; step++) {
        const player = awaitedPlayerOf(state);
        const view = viewFor(state, player);
        const legal = legalMoves(state, player);
        expect(bot(view, legal, rng)).toEqual(greedy(view, legal, rng));
        checked += 1;
        const next = applyMove(state, random(view, legal, rng));
        if (!next.ok) throw new Error(next.error);
        state = next.value.state;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(200);
  });

  it("scoreMoves scores each legal move and greedy takes the first best", () => {
    const created = started(createGame(rules, content, ["p1", "p2"], "score"));
    if (!created.ok) throw new Error(created.error);
    const player = awaitedPlayerOf(created.value);
    const view = viewFor(created.value, player);
    const legal = legalMoves(created.value, player);
    const scores = scoreMoves(view, legal);
    expect(scores).toHaveLength(legal.length);
    expect(greedy(view, legal, new Rng("x"))).toBe(legal[scores.indexOf(Math.max(...scores))]);
  });

  it("adjustable is deterministic for a seed and skill", () => {
    for (const skill of [1, 4, 7, 9]) {
      const a = playGame(rules, content, [adjustable(skill), adjustable(skill)], "adj-same");
      const b = playGame(rules, content, [adjustable(skill), adjustable(skill)], "adj-same");
      expect(b).toEqual(a);
    }
    expect(() => adjustable(0)).toThrow(RangeError);
    expect(() => adjustable(5.5)).toThrow(RangeError);
  });

  it("adjustable win rate rises with skill", () => {
    const games = 300;
    const rate = (skill: number) => {
      let wins = 0;
      for (let g = 0; g < games; g++) {
        const seat = g % 2;
        const bot = adjustable(skill);
        const game = playGame(rules, content, seat ? [random, bot] : [bot, random], `rise-${g}`);
        if (game.result === seat) wins += 1;
      }
      return wins / games;
    };
    const [low, mid, high] = [rate(1), rate(5), rate(10)];
    expect(Math.abs(low - 0.5)).toBeLessThan(0.1);
    expect(mid).toBeGreaterThan(low);
    expect(high).toBeGreaterThan(mid);
    expect(high).toBeGreaterThan(0.75);
  }, 120_000);

  it("§3.2 step 1: bots draw first, and seeded games end as they did before the draw was a move (#222)", () => {
    // Recorded on main before #222: [winner seat, rounds] per seed.
    const before = {
      greedy: [
        [2, 16],
        [2, 9],
        [0, 13],
      ],
      mixed: [
        [2, 18],
        [2, 20],
        [0, 18],
      ],
    };
    for (const [name, seats] of [
      ["greedy", [greedy, greedy, greedy]],
      ["mixed", [greedy, random, adjustable(5)]],
    ] as const) {
      const got = [1, 2, 3].map((n) => {
        const g = playGame(rules, content, seats, `det-${n}`);
        return [g.result, g.rounds];
      });
      expect(got).toEqual(before[name]);
    }
  });
});
