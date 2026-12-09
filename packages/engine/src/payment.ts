import type { CardInstanceId, GameEvent, GameState, PlayerId, PlayerState } from "./types";
import { addToTableau, playerOf, removeOwned, setCards } from "./util";

/** SPEC §3.4 paying debts. Debts wait in `state.pending`, in seat order after the creditor. */

/** Bank and tableau cards a player may pay with. Bull City Wilds can't be used (§4.2). */
export function payableCards(s: GameState, p: PlayerState): CardInstanceId[] {
  const owned = [...p.bank, ...p.tableau.flatMap(setCards)];
  return owned.filter((card) => {
    const def = s.cards[card];
    return !(def?.kind === "wild" && def.districts === "any");
  });
}

export const totalValue = (s: GameState, cards: readonly CardInstanceId[]) =>
  cards.reduce((sum, card) => sum + (s.cards[card]?.value ?? 0), 0);

/** Validates a `pay` move: the awaited debtor, one or more distinct payable cards they own. */
export function checkPay(
  s: GameState,
  player: PlayerId,
  cards: readonly CardInstanceId[],
): string | null {
  const debt = s.pending[0];
  if (s.phase !== "pay" || debt?.type !== "debt" || debt.debtor !== player) return "no debt to pay";
  if (cards.length === 0 || new Set(cards).size !== cards.length)
    return "pay one or more distinct cards";
  const payable = payableCards(s, playerOf(s, player));
  const bad = cards.find((c) => !payable.includes(c));
  return bad === undefined ? null : `can't pay with ${bad}`;
}

function settle(s: GameState, forgiven: number, events: GameEvent[]): void {
  const debt = s.pending.shift();
  if (debt?.type === "debt")
    events.push({ type: "debtSettled", debtor: debt.debtor, creditor: debt.creditor, forgiven });
}

/**
 * Moves the cards to the creditor: properties to their tableau, everything else to their bank.
 * No change is given; a debt is settled once covered or once the debtor has nothing left to pay.
 */
export function pay(s: GameState, cards: readonly CardInstanceId[], events: GameEvent[]): void {
  const debt = s.pending[0];
  if (debt?.type !== "debt") return;
  const debtor = playerOf(s, debt.debtor);
  const creditor = playerOf(s, debt.creditor);
  for (const card of cards) {
    const from = removeOwned(s, debtor, card);
    const kind = s.cards[card]?.kind;
    if (kind === "property" || kind === "wild") addToTableau(s, creditor, card, from);
    else creditor.bank.push(card);
  }
  const remaining = debt.amount - totalValue(s, cards);
  events.push({ type: "paid", debtor: debtor.id, creditor: creditor.id, cards: [...cards] });
  if (remaining <= 0) settle(s, 0, events);
  else if (payableCards(s, debtor).length === 0) settle(s, remaining, events);
  else s.pending[0] = { ...debt, amount: remaining };
}

/**
 * §3.4 autopay with the debtor's choice on: the cards that cover `amount` with the least overpay,
 * then the fewest tableau cards (so cash goes first), then the fewest cards, then the earliest in
 * id order. Null when everything they can pay doesn't cover it. Deterministic.
 */
export function cheapestPayment(
  s: GameState,
  p: PlayerState,
  amount: number,
): CardInstanceId[] | null {
  const ok = new Set(payableCards(s, p));
  return cheapestCards(
    p.bank.filter((c) => ok.has(c)),
    p.tableau.flatMap(setCards).filter((c) => ok.has(c)),
    (c) => s.cards[c]?.value ?? 0,
    amount,
  );
}

/**
 * The selection behind {@link cheapestPayment}, over plain ids and values so a client can run it on
 * its own view and never disagree with Autopay. `bank` and `tableau` are the cards that can pay.
 */
export function cheapestCards(
  bankCards: readonly CardInstanceId[],
  tableauCards: readonly CardInstanceId[],
  worth: (card: CardInstanceId) => number,
  amount: number,
): CardInstanceId[] | null {
  const bank = [...bankCards].sort();
  const tableau = [...tableauCards].sort();
  const cards = [...bank, ...tableau].filter((c) => worth(c) > 0);
  interface Pick {
    tableau: number;
    count: number;
    cards: CardInstanceId[];
  }
  const best: (Pick | undefined)[] = [{ tableau: 0, count: 0, cards: [] }];
  for (const card of cards) {
    const value = worth(card);
    const inTableau = bank.includes(card) ? 0 : 1;
    for (let sum = best.length - 1 + value; sum >= value; sum--) {
      const before = best[sum - value];
      if (!before) continue;
      const now = best[sum];
      const tableauCards = before.tableau + inTableau;
      if (
        !now ||
        tableauCards < now.tableau ||
        (tableauCards === now.tableau && before.count + 1 < now.count)
      )
        best[sum] = {
          tableau: tableauCards,
          count: before.count + 1,
          cards: [...before.cards, card],
        };
    }
  }
  for (let sum = amount; sum < best.length; sum++) if (best[sum]) return best[sum]?.cards ?? null;
  return null;
}

/**
 * §3.4 auto-pay for the debt at the head of the queue. If the debtor owes at least everything
 * payable they own, the engine pays it all (or forgives it if they own nothing). With their
 * autopay preference on it also pays when there is a choice, with `cheapestPayment`. Returns
 * whether the debt was settled.
 */
export function autoPayHead(s: GameState, events: GameEvent[]): boolean {
  const debt = s.pending[0];
  if (debt?.type !== "debt") return false;
  const payable = payableCards(s, playerOf(s, debt.debtor));
  if (payable.length === 0) {
    settle(s, debt.amount, events);
    return true;
  }
  const debtor = playerOf(s, debt.debtor);
  const forced = s.rules.payments.autoPay && debt.amount >= totalValue(s, payable);
  // with the preference on, a debt they can't cover is paid in full, as the forced payment would
  const chosen = debtor.prefs.autoPay ? (cheapestPayment(s, debtor, debt.amount) ?? payable) : null;
  if (!forced && !chosen) return false;
  events.push({ type: "autoResolved", player: debt.debtor, kind: "pay" });
  pay(s, forced ? payable : (chosen ?? payable), events);
  return true;
}
