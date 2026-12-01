import { districtName } from "./card";
import { setStatus } from "./table-summary";
import type { PropertySet, View } from "./types";

/** What a player has on the table (#89), as the steal popup and the opponent trays show it. Pure. */

/** A set's cards, with its Landmark and Icon. */
export const setCards = (set: PropertySet): string[] => [
  ...set.cards,
  ...(set.landmark ? [set.landmark] : []),
  ...(set.icon ? [set.icon] : []),
];

export interface HeldSet {
  set: PropertySet;
  name: string;
  /** "2/3", or "FULL" for a complete set (which Buyout and Swap Meet can't touch, §4.5). */
  label: string;
  full: boolean;
  cards: string[];
}

export function holdingsOf(view: View, player: string) {
  const p = view.players.find((x) => x.id === player);
  const sets: HeldSet[] = (p?.tableau ?? []).map((set) => {
    const { full, label } = setStatus(set, view);
    return { set, name: districtName(set.district, view), label, full, cards: setCards(set) };
  });
  const bank = p?.bank ?? [];
  const bankTotal = bank.reduce((n, c) => n + (view.cards[c]?.value ?? 0), 0);
  return { sets, bank, bankTotal };
}

/** Where a card is on the table: whose it is, and which set or bank it sits in. */
export function ownerOf(view: View, card: string) {
  for (const p of view.players) {
    if (p.bank.includes(card)) return { player: p.id, bank: true as const };
    const set = p.tableau.find((s) => setCards(s).includes(card));
    if (set) return { player: p.id, bank: false as const, held: holdingsOfSet(view, set) };
  }
  return null;
}

function holdingsOfSet(view: View, set: PropertySet): HeldSet {
  const { full, label } = setStatus(set, view);
  return { set, name: districtName(set.district, view), label, full, cards: setCards(set) };
}
