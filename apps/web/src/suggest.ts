import { scoreMoves } from "@bull-city-blocks/bots";
import { cheapestCards } from "@bull-city-blocks/engine";
import { districtName } from "./card";
import type { Field } from "./choice-flows";
import { fieldOf, matching } from "./choice-flows";
import { holdingsOf, setCards } from "./holdings";
import { rentNow } from "./table-summary";
import type { Move, View } from "./types";

/**
 * Suggestions (#101). Pure, and built only from the viewer's own `View`: other players' hands are
 * never in it. A suggestion points at one option; nothing is hidden, disabled or reordered.
 */
export interface Suggestion {
  /** The suggested option (`null` is a real option for Rent Hike). */
  option: string | null;
  /** One line saying why. */
  reason: string;
}

const value = (view: View, card: string) => view.cards[card]?.value ?? 0;

/** The rent a district charges its owner now: the best of their sets there. */
const rentOf = (view: View, owner: string, district: string) =>
  Math.max(
    0,
    ...(view.players.find((p) => p.id === owner)?.tableau ?? [])
      .filter((s) => s.district === district)
      .map((s) => rentNow(s, view)),
  );

/** Does taking `card` finish one of the viewer's open sets? */
function completes(view: View, card: string): string | null {
  const def = view.cards[card];
  const d = def?.kind === "property" ? def.district : undefined;
  const set = view.players
    .find((p) => p.id === view.viewer)
    ?.tableau.find(
      (s) => s.district === d && s.cards.length < (view.districts[d ?? ""]?.setSize ?? 0),
    );
  return d !== undefined && set && set.cards.length + 1 >= (view.districts[d]?.setSize ?? 0)
    ? districtName(d, view)
    : null;
}

/**
 * Ranks the options of one choice step (`field`) among the `candidates` still possible. The bot's
 * `scoreMoves` decides first, so the hint follows the greedy priorities; the detail that scoring
 * leaves tied (cash, card value, rent) breaks ties. The first option wins a remaining tie.
 */
export function suggest(
  view: View,
  candidates: readonly Move[],
  field: Field,
  options: readonly (string | null)[],
): Suggestion | null {
  const left = matching(candidates, {});
  const scores = scoreMoves(view, left);
  const detail = (m: Move, v: string | null): number => {
    if (v === null) return 0;
    switch (field) {
      case "target":
        // A steal of a district is judged by that district's rent, a rent or a take by their cash.
        return m.type === "playAction" && m.district !== undefined
          ? rentOf(view, v, m.district)
          : holdingsOf(view, v).bankTotal;
      case "take":
        return value(view, v);
      case "give":
        return -value(view, v);
      case "district":
        return rentOf(view, m.type === "playAction" && m.target ? m.target : view.viewer, v);
      default:
        return 0;
    }
  };
  let best: { option: string | null; rank: [number, number]; move: Move } | null = null;
  for (const option of options) {
    // `None` (null) means "bank it" on every step but Rent Hike, where it means "No hike".
    if (option === null && field !== "hike") continue;
    left.forEach((m, i) => {
      if (fieldOf(m, field) !== option) return;
      const rank: [number, number] = [scores[i] ?? 0, detail(m, option)];
      if (!best || rank[0] > best.rank[0] || (rank[0] === best.rank[0] && rank[1] > best.rank[1]))
        best = { option, rank, move: m };
    });
  }
  const top = best as { option: string | null; rank: [number, number]; move: Move } | null;
  const reason = top && reasonFor(view, field, top.option, top.rank[1], top.move);
  return top && reason ? { option: top.option, reason } : null;
}

/** One line for the winner, or null when it would only claim "$0" (that says nothing). */
function reasonFor(
  view: View,
  field: Field,
  option: string | null,
  detail: number,
  move: Move,
): string | null {
  if (option === null) return "Keeps your plays";
  switch (field) {
    case "target": {
      if (move.type === "playAction" && move.take) {
        const set = completes(view, move.take);
        if (set) return `Has a card that completes your ${set} set`;
      }
      if (detail <= 0) return null;
      return move.type === "playAction" && move.district !== undefined
        ? `Biggest rent: $${detail}`
        : `They have the most cash ($${detail})`;
    }
    case "take": {
      const set = completes(view, option);
      return set ? `Completes your ${set} set` : `Highest-value card ($${detail})`;
    }
    case "give":
      return `Lowest-value card ($${-detail})`;
    case "district":
      return detail > 0 ? `Biggest rent: $${detail}` : null;
    default:
      return "Doubles the rent";
  }
}

/** Why a set of cards is a good payment: exact, overpaying by the least, or everything you have. */
export interface PaymentSuggestion {
  cards: string[];
  reason: string;
}

/**
 * §3.4: the cards Autopay would pay with, from the viewer's own bank and tableau. It is the
 * engine's own `cheapestCards`, so the hint and Autopay cannot disagree. A debt that can't be
 * covered suggests everything payable, which is what the engine pays.
 */
export function suggestPayment(
  view: View,
  payable: readonly string[],
  debt: number,
): PaymentSuggestion {
  const me = view.players.find((p) => p.id === view.viewer);
  const ok = new Set(payable);
  const bank = (me?.bank ?? []).filter((c) => ok.has(c));
  const table = (me?.tableau ?? []).flatMap(setCards).filter((c) => ok.has(c));
  const cards = cheapestCards(bank, table, (c) => value(view, c), debt);
  if (!cards) return { cards: [...payable], reason: "Everything you have; the rest is forgiven" };
  const total = cards.reduce((n, c) => n + value(view, c), 0);
  const cash = cards.every((c) => bank.includes(c));
  const what = cash ? "your cash" : "cash and properties";
  return {
    cards,
    reason:
      total === debt
        ? `Exact: $${total} from ${what}`
        : `Overpays by $${total - debt}, the least possible`,
  };
}
