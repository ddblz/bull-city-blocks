import { type ActionId, actionText } from "./action-text";
import { BANK_ID, droppedOn, resolveDrop, targetsOf } from "./drop-targets";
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
      return view.rules.upgrades.onIncomplete
        ? "PLAY · Upgrade a set"
        : "PLAY · Upgrade a complete district";
    default:
      return "PLAY · Add to your districts";
  }
}

/** "BANK · +$1, no effect" */
export const bankText = (card: string, view: View) =>
  `+$${view.cards[card]?.value ?? 0}, no effect`;
const bankLabel = (card: string, view: View) => `BANK · ${bankText(card, view)}`;

/** The words for every place `card` can be dropped, by target id. */
export function outcomeLabels(card: string, moves: readonly Move[], view: View) {
  const labels: Record<string, string> = {};
  for (const m of moves) {
    const text = m.type === "bank" ? bankLabel(card, view) : playLabel(card, view);
    for (const id of targetsOf(m, view)) labels[id] ??= text;
  }
  // An action dropped in the middle that still needs a target is not a finished outcome (#197).
  if (labels["area:play"] && droppedOn(moves, view, "area:play").length > 0) {
    if (resolveDrop(moves, view, "area:play").kind === "choose")
      labels["area:play"] = `Play ${view.cards[card]?.name ?? "card"}: then choose a target`;
  }
  return labels;
}
