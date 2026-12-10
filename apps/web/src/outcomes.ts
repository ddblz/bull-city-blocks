import { type ActionId, actionText } from "./action-text";
import { BANK_ID, targetsOf } from "./drop-targets";
import type { Move, View } from "./types";

/** "PLAY · Draw 2 cards": what playing a card does, in words. */
export function playLabel(card: string, view: View): string {
  const c = view.cards[card];
  switch (c?.kind) {
    case "action":
      return `PLAY · ${actionText(c.action as ActionId, view.rules).replace(/\.$/, "")}`;
    case "rent":
      return "PLAY · Charge rent";
    case "landmark":
    case "icon":
      return "PLAY · Upgrade a complete district";
    default:
      return "PLAY · Add to your districts";
  }
}

/** "BANK · +$1, no effect" */
export const bankText = (card: string, view: View) =>
  `+$${view.cards[card]?.value ?? 0}, no effect`;
export const bankLabel = (card: string, view: View) => `BANK · ${bankText(card, view)}`;

/** The words for every place `card` can be dropped, by target id. */
export function outcomeLabels(card: string, moves: readonly Move[], view: View) {
  const labels: Record<string, string> = {};
  for (const m of moves) {
    const text = m.type === "bank" ? bankLabel(card, view) : playLabel(card, view);
    for (const id of targetsOf(m, view)) labels[id] ??= text;
  }
  return labels;
}
