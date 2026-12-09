import { applyMove, cheapestCards } from "@bull-city-blocks/engine";
import { describe, expect, it } from "vitest";
import { nextStep } from "./choice-flows";
import { suggest, suggestPayment } from "./suggest";
import { setOf, table } from "./test-dom";
import type { Move } from "./types";

type Stage = Parameters<typeof table>[0];

/** The suggestion for the first choice step of one card's moves, on a table set up by `stage`. */
function first(card: string, stage: Stage, keep: (m: Move) => boolean = () => true) {
  const { view, moves } = table(stage);
  const left = moves.filter((m) => "card" in m && m.card === card && keep(m));
  const step = nextStep(left, {});
  if (step.kind !== "choose") throw new Error("no choice");
  return { step, hint: suggest(view, left, step.field, step.options) };
}

describe("suggestions for choices (#101)", () => {
  it("§4.5 Buyout suggests the card that completes your set", () => {
    const { hint } = first(
      "buyout:1:1",
      ({ me, p2, take }) => {
        me.hand = take(["buyout:1:1"]);
        me.tableau = [setOf("duke", take(["west-campus:1:1", "east-campus:1:1"]))];
        p2.tableau = [
          setOf("transit", take(["godurham:1:1", "durham-station:1:1"])),
          setOf("duke", take(["erwin-rd:1:1"])),
        ];
      },
      (m) => m.type === "playAction" && m.target === "p2",
    );
    expect(hint).toMatchObject({ option: "erwin-rd:1:1", reason: "Completes your Duke set" });
  });

  it("§4.5 Buyout otherwise suggests the highest-value card", () => {
    const { hint } = first(
      "buyout:1:1",
      ({ me, p2, take }) => {
        me.hand = take(["buyout:1:1"]);
        p2.tableau = [
          setOf("transit", take(["godurham:1:1", "durham-station:1:1"])),
          setOf("duke", take(["erwin-rd:1:1"])),
        ];
      },
      (m) => m.type === "playAction" && m.target === "p2",
    );
    expect(hint?.option).toBe("erwin-rd:1:1"); // $4 against Transit's $2s
    expect(hint?.reason).toBe("Highest-value card ($4)");
  });

  it("§4.5 Swap Meet takes the card that completes a set and gives the lowest-value card", () => {
    const stage: Stage = ({ me, p2, take }) => {
      me.hand = take(["swap-meet:1:1"]);
      me.tableau = [
        setOf("duke", take(["west-campus:1:1", "east-campus:1:1"])),
        setOf("transit", take(["godurham:1:1"])),
      ];
      me.bank = [];
      p2.tableau = [setOf("duke", take(["erwin-rd:1:1"])), setOf("hayti", take(["lawson-st:1:1"]))];
    };
    const { view, moves } = table(stage);
    const left = moves.filter((m) => m.type === "playAction" && m.card === "swap-meet:1:1");
    const take = nextStep(left, {});
    if (take.kind !== "choose") throw new Error("no choice");
    expect(suggest(view, left, "take", take.options)?.option).toBe("erwin-rd:1:1");
    const picked = { take: "erwin-rd:1:1" };
    const give = nextStep(left, picked);
    if (give.kind !== "choose") throw new Error("no choice");
    const mine = left.filter((m) => m.type === "playAction" && m.take === "erwin-rd:1:1");
    const hint = suggest(view, mine, "give", give.options);
    const values = give.options.map((c) => view.cards[c as string]?.value ?? 0);
    expect(view.cards[hint?.option as string]?.value).toBe(Math.min(...values));
  });

  it("§4.5 Hostile Takeover suggests the district with the highest rent", () => {
    const { hint } = first("hostile-takeover:1:1", ({ me, p2, take }) => {
      me.hand = take(["hostile-takeover:1:1"]);
      p2.tableau = [
        setOf(
          "transit",
          take([
            "godurham:1:1",
            "durham-station:1:1",
            "bull-city-connector:1:1",
            "triangle-transit:1:1",
          ]),
        ),
        setOf("hayti", take(["lawson-st:1:1", "fayetteville-st:1:1", "alston-ave:1:1"])),
      ];
    });
    expect(hint?.reason).toMatch(/^Biggest rent: \$\d+$/);
  });

  it("§4.6 Wild Rent suggests the target with the most cash", () => {
    const { hint } = first("wild-rent:1:1", ({ me, p2, p3, take }) => {
      me.hand = take(["wild-rent:1:1"]);
      me.tableau = [setOf("duke", take(["erwin-rd:1:1"]))];
      p2.bank = take(["cash-1:1:1"]);
      p3.bank = take(["cash-5:1:1", "cash-3:1:1"]);
    });
    expect(hint).toMatchObject({ option: "p3", reason: "They have the most cash ($8)" });
  });

  it("a tie goes to the first option", () => {
    const { step, hint } = first("wild-rent:1:1", ({ me, p2, p3, take }) => {
      me.hand = take(["wild-rent:1:1"]);
      me.tableau = [setOf("duke", take(["erwin-rd:1:1"]))];
      p2.bank = take(["cash-1:1:1"]);
      p3.bank = take(["cash-1:1:2"]);
    });
    expect(hint?.option).toBe(step.options[1]); // the first real option; None is not one
  });

  it("says nothing when the only claim would be $0", () => {
    const { hint } = first("wild-rent:1:1", ({ me, take }) => {
      me.hand = take(["wild-rent:1:1"]);
      me.tableau = [setOf("duke", take(["erwin-rd:1:1"]))];
    });
    expect(hint).toBeNull();
  });

  it("§3.1 uses only the viewer's view: other players' hands change nothing", () => {
    const stage =
      (hand: string[]): Stage =>
      ({ me, p2, p3, take }) => {
        me.hand = take(["wild-rent:1:1"]);
        me.tableau = [setOf("duke", take(["erwin-rd:1:1"]))];
        p2.bank = take(["cash-1:1:1"]);
        p3.bank = take(["cash-1:1:2"]);
        p2.hand = take(hand);
      };
    const a = first("wild-rent:1:1", stage(["cash-5:1:1", "cash-4:1:1"])).hint;
    const b = first("wild-rent:1:1", stage(["appeal:1:1"])).hint;
    expect(a).toEqual(b);
  });
});

describe("§3.4 the payment suggestion", () => {
  /** p2 plays a rent card against p1, who owns `bank` and a Duke set of `duke`. */
  const owe = (bank: string[], duke: string[], amount: number) => {
    const t = table(({ me, take }) => {
      me.bank = take(bank);
      if (duke.length > 0) me.tableau = [setOf("duke", take(duke))];
    });
    t.state.phase = "pay";
    t.state.pending = [{ type: "debt", debtor: "p1", creditor: "p2", amount }];
    return t;
  };
  const payable = (v: ReturnType<typeof table>["view"]) => {
    const me = v.players.find((p) => p.id === "p1");
    return [...(me?.bank ?? []), ...(me?.tableau.flatMap((s) => s.cards) ?? [])];
  };

  it("§3.4 $1 owed with a $1 in the bank suggests that card", () => {
    const { view } = owe(["cash-1:1:1", "cash-3:1:1"], [], 1);
    const s = suggestPayment(view, payable(view), 1);
    expect(s.cards).toEqual(["cash-1:1:1"]);
    expect(s.reason).toBe("Exact: $1 from your cash");
  });

  it("§3.4 with no exact card it overpays as little as possible, cash before properties", () => {
    const { view } = owe(["cash-3:1:1", "cash-5:1:1"], ["erwin-rd:1:1"], 2);
    const s = suggestPayment(view, payable(view), 2);
    expect(s.cards).toEqual(["cash-3:1:1"]);
    expect(s.reason).toBe("Overpays by $1, the least possible");
  });

  it("§3.4 a debt you can't cover suggests everything you have", () => {
    const { view } = owe(["cash-1:1:1"], [], 9);
    expect(suggestPayment(view, payable(view), 9).cards).toEqual(["cash-1:1:1"]);
  });

  it("§3.4 the suggestion matches what Autopay would pay", () => {
    for (const amount of [1, 2, 4, 5, 7, 9]) {
      const bank = ["cash-1:1:1", "cash-2:1:1", "cash-3:1:1", "cash-5:1:1"];
      const duke = ["west-campus:1:1", "east-campus:1:1"];
      const { view, state } = owe(bank, duke, amount);
      const suggested = suggestPayment(view, payable(view), amount).cards;
      const me = state.players[0];
      if (!me) throw new Error("no player");
      me.prefs.autoPay = true;
      const before = [...me.bank, ...me.tableau.flatMap((s) => s.cards)];
      const paid = applyMove(state, { type: "pay", player: "p1", cards: suggested });
      if (!paid.ok) throw new Error(paid.error);
      const mine = paid.value.state.players[0];
      const after = [...(mine?.bank ?? []), ...(mine?.tableau.flatMap((s) => s.cards) ?? [])];
      // paying exactly the suggestion removes exactly those cards, and the engine's own selection agrees
      expect(before.filter((c) => !after.includes(c)).sort()).toEqual([...suggested].sort());
      const auto = cheapestCards(
        before.filter((c) => bank.includes(c)),
        before.filter((c) => duke.includes(c)),
        (c) => view.cards[c]?.value ?? 0,
        amount,
      );
      expect([...suggested].sort()).toEqual([...(auto ?? [])].sort());
    }
  });
});
