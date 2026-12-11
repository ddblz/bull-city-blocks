import { districtName } from "./card";
import { matching, nextStep, type Step } from "./choice-flows";
import { ownerOf } from "./holdings";
import { suggest } from "./suggest";
import type { Move, View } from "./types";

/**
 * Drop targets (#119). Pure: they come from the legal moves of one card, so a drop can only finish
 * a move that is in `legalMoves`. A target id is `set:<player>:<first card>`, `player:<id>` (a
 * nameplate), `area:mine` (your own row) or `area:play` (the middle of the table).
 */
/** The drop target id of your bank pile (#120). */
export const BANK_ID = "bank:mine";

export const setId = (player: string, first: string) => `set:${player}:${first}`;

/** The sets `player` has in `district`, as target ids. */
function setsIn(view: View, player: string, district: string): string[] {
  return (view.players.find((p) => p.id === player)?.tableau ?? [])
    .filter((s) => s.district === district)
    .map((s) => setId(player, s.cards[0] ?? s.district));
}

/** Where a move can be dropped: every place whose drop implies (part of) it. */
export function targetsOf(move: Move, view: View): string[] {
  switch (move.type) {
    case "playAction": {
      // Every action can be dropped in the middle (#197); a targeted one then asks for its target.
      if (move.target === undefined) return ["area:play"];
      if (move.district !== undefined)
        return ["area:play", ...setsIn(view, move.target, move.district)];
      const held = move.take ? ownerOf(view, move.take)?.held : undefined;
      if (held) return ["area:play", setId(move.target, held.set.cards[0] ?? held.set.district)];
      return ["area:play", `player:${move.target}`];
    }
    case "playRent": {
      const own = setsIn(view, move.player, move.district);
      const here = own.length > 0 ? own : ["area:mine"];
      // A Wild Rent aimed at one player can be dropped in the middle and asks for the player.
      return move.target === undefined ? here : ["area:play", ...here];
    }
    case "playUpgrade": {
      const own = setsIn(view, move.player, move.district);
      return own.length > 0 ? own : ["area:mine"];
    }
    case "playProperty":
      return ["area:mine", ...(move.district ? setsIn(view, move.player, move.district) : [])];
    case "bank":
      return [BANK_ID];
    default:
      return [];
  }
}

/** Everywhere this card can be dropped. */
export function dropTargets(moves: readonly Move[], view: View): Set<string> {
  return new Set(moves.flatMap((m) => targetsOf(m, view)));
}

/** The moves still possible once the card is dropped on `target`. */
export const droppedOn = (moves: readonly Move[], view: View, target: string): Move[] =>
  moves.filter((m) => targetsOf(m, view).includes(target));

/**
 * What a drop on `target` does: a finished move, or the one question still to ask (the card to
 * give in a Swap Meet, the district for a wild ...). `none` means the drop is not a target.
 */
export function resolveDrop(moves: readonly Move[], view: View, target: string): Step {
  return nextStep(droppedOn(moves, view, target), {});
}

/** The targets of the move the suggestions would pick, for the "Suggested" badge. */
export function suggestedTargets(moves: readonly Move[], view: View): string[] {
  const step = nextStep(moves, {});
  if (step.kind !== "choose") return [];
  const hint = suggest(view, moves, step.field, step.options);
  const best = hint && matching(moves, { [step.field]: hint.option })[0];
  return best ? targetsOf(best, view) : [];
}

/** What a drop target is called, for screen readers: "Player 2's Hayti set", "Your bank". */
export function targetName(id: string, view: View, nameOf: (player: string) => string): string {
  if (id === "area:play") return "Play area";
  if (id === "area:mine") return "Your districts";
  if (id === BANK_ID) return "Your bank";
  const [kind, player = ""] = id.split(":");
  if (kind === "player") return nameOf(player);
  const set = view.players
    .find((p) => p.id === player)
    ?.tableau.find((t) => (t.cards[0] ?? t.district) === id.slice(`set:${player}:`.length));
  return set ? `${nameOf(player)}'s ${districtName(set.district, view)} set` : nameOf(player);
}
