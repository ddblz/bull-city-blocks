import type { RuleSet } from "@bull-city-blocks/engine";
import { fieldLabel, valueAt } from "./config-form";

/** A setting that differs from the chosen preset, with what the preset has (#185). */
export interface Change {
  /** The override path, so an undo can drop it. */
  path: string;
  label: string;
  was: string;
  now: string;
}

/** Plain names for the settings the rules screen tunes; anything else uses the form's label. */
export const LABELS: Record<string, string> = {
  districtsToWin: "Districts to win",
  "draw.perTurn": "Cards drawn each turn",
  playsPerTurn: "Plays per turn",
  "hand.limit": "Hand limit",
  "payments.giveChange": "Change is given",
  "actions.foodTruckRodeo.maxTargets": "Food Truck Rodeo hits",
  "rent.pair.maxTargets": "Pair rent hits",
};

export const show = (v: unknown): string =>
  v === null ? "everyone" : typeof v === "boolean" ? (v ? "yes" : "no") : String(v);

/** Every override, with the value the preset (`defaults`) has for it. Overrides equal to the preset are never kept. */
export const changesFrom = (defaults: RuleSet, overrides: Record<string, unknown>): Change[] =>
  Object.entries(overrides).map(([path, now]) => ({
    path,
    label: LABELS[path] ?? fieldLabel(path),
    was: show(valueAt(defaults, path)),
    now: show(now),
  }));

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "Your game": the room's rules in one short paragraph. */
export function gameSentence(rules: RuleSet, clock: boolean): string {
  const win =
    rules.win.require === "total"
      ? `The first to ${rules.win.total ?? 5} complete districts and builds in total wins.`
      : rules.win.require === "builds"
        ? `The first to ${plural(rules.win.buildsToWin, "build")} on complete districts wins.`
        : `The first to complete ${plural(rules.districtsToWin, "district")} wins.`;
  return [
    `${rules.players.min} to ${rules.players.max} players.`,
    `Draw ${rules.draw.perTurn}, play up to ${rules.playsPerTurn}, hand limit ${rules.hand.limit}.`,
    win,
    clock ? `${rules.clock.turnSeconds} s a turn.` : "No clock.",
  ].join(" ");
}
