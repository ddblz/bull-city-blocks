import {
  createGame,
  type GameState,
  legalMoves,
  loadRuleset,
  parseContent,
  viewFor,
} from "@bull-city-blocks/engine";
import durham from "../../../content/durham.json" with { type: "json" };
import base from "../../../rulesets/base.json" with { type: "json" };
import { started } from "./__fixtures__/started";
import type { Move, PropertySet, View } from "./types";

/** Helpers for the component render tests (#94). Import it from a file that runs under jsdom. */

/** jsdom has no `matchMedia` or `<dialog>.showModal()`; the table's components use both. */
export function stubBrowser(phone = false) {
  window.matchMedia = ((query: string) => ({
    matches: phone,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
}

const content = (() => {
  const parsed = parseContent(durham);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
})();

/** Everyone's cards in the deck, `take` pulls named cards out of it, and `me` ("p1") is to move. */
export interface Stage {
  s: GameState;
  take: (ids: string[]) => string[];
  me: GameState["players"][number];
  p2: GameState["players"][number];
  p3: GameState["players"][number];
}

/** A 3-player game on an empty table, set up by `stage`; returns p1's view and p1's legal moves. */
export function table(stage: (x: Stage) => void): { view: View; moves: Move[]; state: GameState } {
  const rules = loadRuleset("base", [base]);
  if (!rules.ok) throw new Error(rules.error);
  const created = started(createGame(rules.value, content, ["p1", "p2", "p3"], "render-tests"));
  if (!created.ok) throw new Error(created.error);
  const s: GameState = structuredClone(created.value);
  for (const p of s.players) {
    s.deck.push(...p.hand, ...p.bank, ...p.tableau.flatMap((t) => t.cards));
    p.hand = [];
    p.bank = [];
    p.tableau = [];
  }
  s.currentPlayer = "p1";
  const take = (ids: string[]) => {
    const places = [s.deck, ...s.players.flatMap((p) => [p.hand, p.bank])];
    for (const id of ids) for (const l of places) if (l.includes(id)) l.splice(l.indexOf(id), 1);
    return ids;
  };
  const [me, p2, p3] = s.players;
  if (!me || !p2 || !p3) throw new Error("need 3 players");
  stage({ s, take, me, p2, p3 });
  return { view: viewFor(s, "p1"), moves: legalMoves(s, "p1"), state: s };
}

/** A set of `district` holding `cards`, optionally with a Landmark and an Icon. */
export const setOf = (
  district: string,
  cards: string[],
  upgrades: Partial<Pick<PropertySet, "landmark" | "icon">> = {},
): PropertySet => ({ district, cards, ...upgrades });
