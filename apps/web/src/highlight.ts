import { districtName, instanceLabel } from "./card";
import { type Field, fieldOf } from "./choice-flows";
import { holdingsOf, ownerOf } from "./holdings";
import type { Move, View } from "./types";

/**
 * One highlight language for picking a card off the table (#151): what it will do in words (also its
 * accessible name), or why it can't be picked. Colour is never the only signal. Pure.
 */

const VERB: Partial<Record<Field, string>> = { take: "Take", give: "Give" };

/** "Take Club Blvd ($2)": what choosing `card` for `field` does. */
export function outcomeWords(field: Field, card: string, view: View): string {
  return `${VERB[field] ?? "Choose"} ${instanceLabel(card, view)} ($${view.cards[card]?.value ?? 0})`;
}

/** "Complete: can't be taken": why `card` can't be picked, short enough for a tag. */
export function whyNot(field: Field, card: string, view: View): string {
  const owner = ownerOf(view, card);
  const verb = field === "give" ? "given" : field === "take" ? "taken" : "chosen";
  if (owner?.held?.full) return `Complete: can't be ${verb}`;
  if (view.cards[card]?.kind === "wild") return `Wild: can't be ${verb}`;
  if (owner?.bank) return `In the bank: can't be ${verb}`;
  return `Can't be ${verb}`;
}

/** A Swap Meet is two picks: theirs to take, then yours to give. Other moves have no step count. */
export function stepOf(field: Field, fields: readonly Field[]): { n: number; of: number } | null {
  if (!fields.includes("take") || !fields.includes("give")) return null;
  // Choosing the player (a drop in the middle, #197) comes before the two picks and is not one.
  if (field !== "take" && field !== "give") return null;
  return { n: field === "take" ? 1 : 2, of: 2 };
}

/** "Step 1 of 2: pick a property to take". */
export const stepWords = (field: Field, n: number, of: number) =>
  `Step ${n} of ${of}: ${field === "give" ? "pick one of yours to give" : "pick a property to take"}`;

/** What choosing a player, district or Rent Hike answer does, in words, for its button (#255). */
export function choiceWords(
  field: Field,
  value: string | null,
  view: View,
  nameOf: (player: string) => string,
  left: readonly Move[],
): string {
  if (field === "hike") return value === null ? "No Rent Hike" : "Yes, add a Rent Hike";
  if (value === null) return "None";
  if (field === "target") {
    const h = holdingsOf(view, value);
    return `Play on ${nameOf(value)} · ${h.sets.length} set${h.sets.length === 1 ? "" : "s"} · $${h.bankTotal} bank`;
  }
  if (field === "district") {
    const m = left.find((x) => fieldOf(x, "district") === value);
    const who = m?.type === "playAction" && m.target ? ` — ${nameOf(m.target)}'s` : "";
    return `Choose ${districtName(value, view)}${who}`;
  }
  return outcomeWords(field, value, view);
}
