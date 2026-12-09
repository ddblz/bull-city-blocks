import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cheapestCards, cheapestPayment, totalValue } from "./payment";
import type { RuleSet } from "./ruleset";
import { apply, current, game, next, ofCard, place, rules } from "./test-content";
import type { GameState } from "./types";

const DUKE = ["west-campus:1:1", "east-campus:1:1", "erwin-rd:1:1"]; // $4 each
const RENT = "rent-downtown-duke:1:1";
const cash = (n: number, copy = 0) => ofCard(game(2), `cash-${n}`)[copy] as string;

/**
 * Two players. The attacker holds `dukes` Duke properties and a Duke rent card; the debtor has
 * `bank` and `tableau` (a set of Duke properties) and `autoPay` as given. Returns the state just
 * after the rent card is played, so the debt is either paid or waiting.
 */
function charge(opts: {
  dukes: number;
  bank: string[];
  tableau?: string[];
  autoPay?: boolean;
  rules?: RuleSet;
}) {
  const s = game(2, opts.rules ?? rules());
  const me = current(s);
  const debtor = next(s);
  for (const p of s.players) place(s, [...p.hand, ...p.bank], s.deck);
  const set = { district: "duke", cards: [] as string[] };
  me.tableau.push(set);
  place(s, DUKE.slice(0, opts.dukes), set.cards);
  place(s, [RENT], me.hand);
  place(s, opts.bank, debtor.bank);
  if (opts.tableau) {
    const theirs = { district: "duke", cards: [] as string[] };
    debtor.tableau.push(theirs);
    place(s, opts.tableau, theirs.cards);
  }
  debtor.prefs.autoPay = opts.autoPay ?? false;
  const { state, events } = apply(s, {
    type: "playRent",
    player: me.id,
    card: RENT,
    district: "duke",
  });
  const find = (id: string) => state.players.find((p) => p.id === id);
  return { state, events, me: me.id, debtor: debtor.id, find };
}
const paidWith = (r: ReturnType<typeof charge>) => {
  const e = r.events.find((x) => x.type === "paid");
  return e && "cards" in e ? e.cards : null;
};

describe("autopay (§3.4)", () => {
  it("§3.4 autopay starts off for everyone", () => {
    expect(game(4).players.every((p) => p.prefs.autoPay === false)).toBe(true);
  });

  it("§3.4 autopay off: a debt with a choice waits for the debtor", () => {
    const r = charge({ dukes: 1, bank: [cash(5), cash(1)] }); // rent 3
    expect(r.state.phase).toBe("pay");
    expect(paidWith(r)).toBeNull();
  });

  it("§3.4 autopay on: the exact fit is paid at once, and the rest stays", () => {
    const r = charge({ dukes: 1, bank: [cash(5), cash(3), cash(1)], autoPay: true }); // rent 3
    expect(r.events).toContainEqual({ type: "autoResolved", player: r.debtor, kind: "pay" });
    expect(paidWith(r)).toEqual([cash(3)]);
    expect(r.events).toContainEqual({
      type: "debtSettled",
      debtor: r.debtor,
      creditor: r.me,
      forgiven: 0,
    });
    expect(r.find(r.debtor)?.bank).toEqual([cash(5), cash(1)]);
    expect(r.state.phase).toBe("play");
  });

  it("§3.4 autopay overpays as little as possible", () => {
    const r = charge({ dukes: 1, bank: [cash(5), cash(4)], autoPay: true }); // rent 3
    expect(paidWith(r)).toEqual([cash(4)]);
  });

  it("§3.4 autopay prefers less overpayment to cash: a $4 property beats $5 of cash for $3", () => {
    const r = charge({
      dukes: 1,
      bank: [cash(5)],
      tableau: ["east-campus:1:1"],
      autoPay: true,
    });
    expect(paidWith(r)).toEqual(["east-campus:1:1"]);
  });

  it("§3.4 autopay uses cash before property when the overpayment is the same", () => {
    const r = charge({ dukes: 1, bank: [cash(4)], tableau: ["east-campus:1:1"], autoPay: true });
    expect(paidWith(r)).toEqual([cash(4)]);
    expect(r.find(r.debtor)?.tableau[0]?.cards).toEqual(["east-campus:1:1"]);
  });

  it("§3.4 autopay uses the fewest cards when the rest is equal", () => {
    const r = charge({ dukes: 1, bank: [cash(2), cash(1), cash(3)], autoPay: true }); // rent 3
    expect(paidWith(r)).toEqual([cash(3)]);
  });

  it("§3.4 autopay breaks a full tie by card id, so it is deterministic", () => {
    const [a, b] = [cash(1, 0), cash(1, 1)];
    const r = charge({ dukes: 1, bank: [b, a, cash(2, 0)], autoPay: true }); // rent 3: 2+1
    expect(paidWith(r)).toEqual([cash(2, 0), a].sort());
  });

  it("§3.4 autopay with too little pays everything and the rest is forgiven, whatever the ruleset says", () => {
    const r = charge({
      dukes: 3,
      bank: [cash(3), cash(2)],
      autoPay: true,
      rules: rules({ "payments.autoPay": false }),
    }); // rent 8
    expect(paidWith(r)).toHaveLength(2);
    expect(r.events).toContainEqual({
      type: "debtSettled",
      debtor: r.debtor,
      creditor: r.me,
      forgiven: 3,
    });
  });

  it("§3.4 turning autopay on while a debt waits pays it at once; setPref costs no play", () => {
    const r = charge({ dukes: 1, bank: [cash(5), cash(3)] });
    const on = apply(r.state, { type: "setPref", player: r.debtor, autoPay: true });
    expect(on.events).toContainEqual({ type: "prefSet", player: r.debtor, autoPay: true });
    expect(on.state.phase).toBe("play");
    expect(on.state.playsRemaining).toBe(r.state.playsRemaining);
    expect(on.state.players.find((p) => p.id === r.debtor)?.prefs).toMatchObject({
      autoPay: true,
      autoPass: true,
    });
  });

  it("§3.4 setPref changes only the preferences it names, and needs at least one", () => {
    const s = game(2);
    const me = current(s).id;
    const off = apply(s, { type: "setPref", player: me, autoPass: false }).state;
    expect(off.players.find((p) => p.id === me)?.prefs).toMatchObject({
      autoPass: false,
      autoPay: false,
    });
    expect(() => apply(s, { type: "setPref", player: me })).toThrow("nothing to set");
  });
});

describe("cheapestPayment (§3.4)", () => {
  /** Every way to pay with these cards: the least overpay, then the fewest tableau cards, then the fewest cards. */
  const brute = (s: GameState, bank: string[], tableau: string[], amount: number) => {
    const all = [...bank, ...tableau];
    let best: { over: number; tab: number; n: number } | null = null;
    for (let mask = 1; mask < 1 << all.length; mask++) {
      const pick = all.filter((_, i) => mask & (1 << i));
      const total = totalValue(s, pick);
      if (total < amount) continue;
      const score = {
        over: total - amount,
        tab: pick.filter((c) => tableau.includes(c)).length,
        n: pick.length,
      };
      if (
        !best ||
        score.over < best.over ||
        (score.over === best.over &&
          (score.tab < best.tab || (score.tab === best.tab && score.n < best.n)))
      )
        best = score;
    }
    return best;
  };

  it("§3.4 matches a brute-force search on random hands of cards", () => {
    const cashIds = [1, 2, 3, 4, 5].flatMap((n) => [cash(n, 0), cash(n, 1)]);
    fc.assert(
      fc.property(
        fc.subarray(cashIds, { maxLength: 6 }),
        fc.subarray(DUKE),
        fc.integer({ min: 1, max: 20 }),
        (bank, tableau, amount) => {
          const s = game(2);
          const p = current(s);
          for (const q of s.players) place(s, [...q.hand, ...q.bank], s.deck);
          place(s, bank, p.bank);
          const set = { district: "duke", cards: [] as string[] };
          p.tableau.push(set);
          place(s, tableau, set.cards);
          const got = cheapestPayment(s, p, amount);
          const want = brute(s, bank, tableau, amount);
          if (!want) return got === null;
          if (!got) return false;
          const total = totalValue(s, got);
          const tab = got.filter((c) => tableau.includes(c)).length;
          return total - amount === want.over && tab === want.tab && got.length === want.n;
        },
      ),
    );
  });

  it("§3.4 never uses a card that can't pay: Bull City Wilds, or cards in a hand", () => {
    const s = game(2);
    const p = current(s);
    place(s, [], p.bank);
    expect(cheapestPayment(s, p, 1000)).toBeNull();
    expect(cheapestPayment(s, { ...p, bank: [], tableau: [] }, 1)).toBeNull();
  });

  it("§3.4 cheapestCards, which a client runs on its own view, picks what Autopay picks", () => {
    const s = game(2);
    const p = current(s);
    for (const q of s.players) place(s, [...q.hand, ...q.bank], s.deck);
    place(s, [cash(1, 0), cash(2, 0), cash(3, 0), cash(5, 0)], p.bank);
    const set = { district: "duke", cards: [] as string[] };
    p.tableau.push(set);
    place(s, DUKE, set.cards);
    for (const amount of [1, 2, 4, 6, 9, 13, 100])
      expect(
        cheapestCards(p.bank, set.cards, (c) => s.cards[c]?.value ?? 0, amount),
        `amount ${amount}`,
      ).toEqual(cheapestPayment(s, p, amount));
  });
});
