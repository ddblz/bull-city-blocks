import { districtName, isComplete } from "./card";
import { setCards } from "./holdings";
import type { View } from "./types";

/** Identical payable cards (same card id, e.g. four `cash-1` bills), shown as one stack. */
export interface PayStack {
  key: string;
  name: string;
  value: number;
  ids: string[];
}

/** Where payable cards come from: the bank, or one set. */
export interface PayGroup {
  key: string;
  title: string;
  /** Total value of the payable cards in this group. */
  subtotal: number;
  count: number;
  open: boolean;
  /** The set is complete, so paying with its cards breaks it (§3.5). */
  breaks: boolean;
  stacks: PayStack[];
}

/** The card id of an instance: `cash-1:2:7` is a copy of `cash-1`. */
export const cardIdOf = (instance: string) => instance.split(":")[0] ?? instance;

function stacksOf(ids: readonly string[], view: View): PayStack[] {
  const byKey = new Map<string, PayStack>();
  for (const id of ids) {
    const key = cardIdOf(id);
    const card = view.cards[id];
    const stack = byKey.get(key) ?? {
      key,
      name: card?.name ?? "a card",
      value: card?.value ?? 0,
      ids: [],
    };
    stack.ids.push(id);
    byKey.set(key, stack);
  }
  return [...byKey.values()];
}

/** SPEC §3.4: the debtor's payable cards grouped as Bank first, then each set. Pure. */
export function payGroups(payable: readonly string[], view: View, debtor: string): PayGroup[] {
  const me = view.players.find((p) => p.id === debtor);
  const left = new Set(payable);
  const take = (cards: readonly string[]) => cards.filter((c) => left.delete(c));
  const make = (
    key: string,
    title: string,
    ids: string[],
    open: boolean,
    breaks: boolean,
  ): PayGroup => ({
    key,
    title,
    subtotal: ids.reduce((n, c) => n + (view.cards[c]?.value ?? 0), 0),
    count: ids.length,
    open,
    breaks,
    stacks: stacksOf(ids, view),
  });
  const groups: PayGroup[] = [];
  const bank = take(me?.bank ?? []);
  if (bank.length > 0) groups.push(make("bank", "Bank", bank, true, false));
  (me?.tableau ?? []).forEach((set, i) => {
    const ids = take(setCards(set));
    if (ids.length > 0) {
      const title = `${districtName(set.district, view)} set`;
      groups.push(make(`set-${i}`, title, ids, false, isComplete(set, view)));
    }
  });
  if (left.size > 0) groups.push(make("other", "Other", [...left], false, false));
  return groups;
}

/** Select `n` of a stack's cards, keeping the rest of the selection and its order. */
export function setStackCount(selected: readonly string[], ids: readonly string[], n: number) {
  const own = selected.filter((c) => ids.includes(c));
  if (n <= own.length) {
    const drop = new Set(own.slice(n));
    return selected.filter((c) => !drop.has(c));
  }
  const add = ids.filter((c) => !own.includes(c)).slice(0, n - own.length);
  return [...selected, ...add];
}
