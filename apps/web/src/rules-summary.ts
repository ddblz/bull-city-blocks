import { type RuleSet, winTotal } from "@bull-city-blocks/engine";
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

/** The win rule in words. With `players` it names the total in force; without, every tier. */
export function victoryText(rules: RuleSet, players?: number): string {
  const { win } = rules;
  if (win.require === "builds")
    return `The first to ${plural(win.buildsToWin, "build")} on complete districts wins.`;
  if (win.require === "districts")
    return `The first to complete ${plural(rules.districtsToWin, "district")} wins.`;
  const tiers = (win.totalByPlayers ?? [])
    .map((t) => `${t.total} at ${t.players[0]} to ${t.players[1]} players`)
    .join(", ");
  const total =
    players === undefined
      ? `${win.total ?? winTotal(win, 0)} in total${tiers && ` (${tiers})`}`
      : `${winTotal(win, players)} in total`;
  return `The first to ${total} complete districts and builds wins.`;
}

/** The rules screen's "Victory" row. */
export const victoryRow = (rules: RuleSet, players?: number) => ({
  label: "Victory",
  value: victoryText(rules, players),
});

/** "Your game": the room's rules in one short paragraph. */
export function gameSentence(rules: RuleSet, clock: boolean, players?: number): string {
  const win = victoryText(rules, players);
  return [
    `${rules.players.min} to ${rules.players.max} players.`,
    `Draw ${rules.draw.perTurn}, play up to ${rules.playsPerTurn}, hand limit ${rules.hand.limit}.`,
    win,
    clock ? `${rules.clock.turnSeconds} s a turn.` : "No clock.",
  ].join(" ");
}
