import { winTotal } from "@bull-city-blocks/engine";
import { isComplete } from "./card";
import type { PropertySet, View } from "./types";

/** The table's numbers (#58): set progress, plays, rent and the hand's layout. Pure. */

type Player = View["players"][number];

/** A set's progress (§3.5): "2/3", or "FULL" once it has enough cards and a property. */
export function setStatus(set: PropertySet, view: View) {
  const size = view.districts[set.district]?.setSize ?? 0;
  const full = isComplete(set, view);
  return {
    size,
    have: set.cards.length,
    full,
    label: full ? "FULL" : `${set.cards.length}/${size}`,
  };
}

/** Different districts a player has completed: what counts toward winning (§3.2). */
export const districtsDone = (player: Player, view: View) =>
  new Set(player.tableau.filter((s) => isComplete(s, view)).map((s) => s.district)).size;

/** Progress toward the room's win condition (§3.2), counted as the engine counts it. */
export function winProgress(player: Player, view: View) {
  // Saved rooms from before `win` existed have no such field: they play the classic rule.
  const win = view.rules.win ?? { require: "districts" as const, buildsToWin: 3 };
  const done = new Set(player.tableau.filter((s) => isComplete(s, view)).map((s) => s.district));
  const built = new Set<string>();
  for (const set of player.tableau) {
    if (win.require === "builds" && !done.has(set.district)) continue;
    if (set.landmark) built.add(`${set.district}:landmark`);
    if (set.icon) built.add(`${set.district}:icon`);
  }
  const [districts, builds] = [done.size, built.size];
  const [have, target, word] = {
    districts: [districts, view.rules.districtsToWin, "sets"],
    builds: [builds, win.buildsToWin, "builds"],
    total: [districts + builds, winTotal(win, view.players.length), ""],
  }[win.require] as [number, number, string];
  const parts = `(${plural(districts, "district")}, ${plural(builds, "build")})`;
  return {
    districts,
    builds,
    have,
    target,
    toWin:
      word === "sets" ? `${have} of ${target} complete districts` : `${have} of ${target} ${parts}`,
    detail: `${have}/${target} ${word || parts}`,
  };
}

/** What counts toward winning, for a tooltip or a visible label: "Complete districts plus Landmark and Icon builds. 7 wins." */
export function whatCounts(player: Player, view: View): string {
  const { target } = winProgress(player, view);
  const rule = {
    districts: "Complete districts",
    builds: "Landmark and Icon builds on complete districts",
    total: "Complete districts plus Landmark and Icon builds",
  }[view.rules.win?.require ?? "districts"];
  return `${rule}. ${target} wins.`;
}

/** What actually won, for the game-over line: "Won with 3 builds and 4 complete districts". */
export function wonWith(player: Player, view: View): string {
  const w = winProgress(player, view);
  const [d, b] = [plural(w.districts, "complete district"), plural(w.builds, "build")];
  const win = view.rules.win?.require;
  return `Won with ${win === "builds" ? b : win === "total" ? `${b} and ${d}` : d}`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Plays used and left this turn, or null outside the play phase. */
export function playPips(view: View) {
  if (view.phase !== "play") return null;
  const total = view.rules.playsPerTurn;
  return { total, left: view.playsRemaining, used: Math.max(0, total - view.playsRemaining) };
}

/** What a set still needs: "Needs 2 more", or a property card once it has enough cards. */
export function needsText(set: PropertySet, view: View): string {
  const { full, size, have } = setStatus(set, view);
  if (full) return "complete";
  return have >= size ? "needs a property card" : `needs ${size - have} more`;
}

/** What a set would charge now (§3.5): its ladder step, plus a Landmark's and an Icon's bonus. */
export function rentNow(set: PropertySet, view: View): number {
  const ladder = view.districts[set.district]?.rent ?? [];
  const { landmarkBonus, iconBonus } = view.rules.upgrades;
  const step = ladder[Math.min(set.cards.length, ladder.length) - 1] ?? 0;
  return step + (set.landmark ? landmarkBonus : 0) + (set.icon ? iconBonus : 0);
}

/** "Rent $7 · +$3 Landmark", with the full-set rent while the set is unfinished. */
export function rentLine(set: PropertySet, view: View): string {
  const { landmarkBonus, iconBonus } = view.rules.upgrades;
  const parts = [`Rent $${rentNow(set, view)}`];
  if (!isComplete(set, view))
    parts.push(`full set $${view.districts[set.district]?.rent.at(-1) ?? 0}`);
  if (set.landmark) parts.push(`+$${landmarkBonus} Landmark`);
  if (set.icon) parts.push(`+$${iconBonus} Icon`);
  return parts.join(" · ");
}
