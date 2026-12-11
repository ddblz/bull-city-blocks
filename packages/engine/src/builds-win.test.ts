import { describe, expect, it } from "vitest";
import { apply, arena, game, giveSet, rules } from "./test-content";
import { builds } from "./turn";
import type { GameState, PlayerState } from "./types";
import { removeOwned } from "./util";

const DUKE = ["west-campus:1:1", "east-campus:1:1", "erwin-rd:1:1"];
const OWD = ["ninth-st:1:1", "hillsborough-rd:1:1"];
const WALLTOWN = ["onslow-st:1:1", "berkeley-st:1:1"];
const [LANDMARK_A, LANDMARK_B, ICON] = ["golden-belt:1:1", "carolina-theatre:1:1", "dpac:1:1"];
const BANK_CARD = "cash-1:1:1";
const buildsRules = () => rules({ "win.require": "builds", "win.buildsToWin": 3 });

/** Puts upgrades straight onto a set of `p`, taking them out of the deck. */
function upgrade(s: GameState, p: PlayerState, district: string, landmark?: string, icon?: string) {
  const set = p.tableau.find((t) => t.district === district);
  for (const card of [landmark, icon]) if (card) s.deck.splice(s.deck.indexOf(card), 1);
  if (set && landmark) set.landmark = landmark;
  if (set && icon) set.icon = icon;
}

describe("builds-win variant (§5)", () => {
  it("§3.2 builds-win: three complete districts do not win", () => {
    const { s, me } = arena(3, [BANK_CARD], [], gameWith(buildsRules()));
    giveSet(s, me, "duke", DUKE);
    giveSet(s, me, "old-west-durham", OWD);
    giveSet(s, me, "walltown", WALLTOWN);
    const t = apply(s, { type: "bank", player: me.id, card: BANK_CARD }).state;
    expect(t.result).toBeNull();
    expect(builds(t, me.id)).toBe(0);
  });

  it("§3.2 builds-win: one district with Landmark and Icon plus one with a Landmark wins", () => {
    const { s, me } = arena(3, [BANK_CARD], [], gameWith(buildsRules()));
    giveSet(s, me, "duke", DUKE);
    giveSet(s, me, "walltown", WALLTOWN);
    upgrade(s, me, "duke", LANDMARK_A, ICON);
    upgrade(s, me, "walltown", LANDMARK_B);
    expect(builds(s, me.id)).toBe(3);
    expect(apply(s, { type: "bank", player: me.id, card: BANK_CARD }).state.result).toBe(me.id);
  });

  it("§3.2 builds-win: builds on incomplete districts do not count", () => {
    const { s, me } = arena(3, [], [], gameWith(buildsRules()));
    giveSet(s, me, "duke", DUKE);
    giveSet(s, me, "walltown", WALLTOWN.slice(0, 1));
    upgrade(s, me, "duke", LANDMARK_A, ICON);
    upgrade(s, me, "walltown", LANDMARK_B);
    expect(builds(s, me.id)).toBe(2);
  });

  it("§3.5 builds-win: a district that stops being complete loses its builds", () => {
    const { s, me } = arena(3, [], [], gameWith(buildsRules()));
    giveSet(s, me, "duke", DUKE);
    giveSet(s, me, "walltown", WALLTOWN);
    upgrade(s, me, "duke", LANDMARK_A, ICON);
    upgrade(s, me, "walltown", LANDMARK_B);
    removeOwned(s, me, "erwin-rd:1:1");
    expect(builds(s, me.id)).toBe(1);
    expect(me.bank).toEqual([LANDMARK_A, ICON]);
  });

  it("§3.2 builds-win: win during another player's turn", () => {
    const { s, me, them } = arena(3, [BANK_CARD], [], gameWith(buildsRules()));
    giveSet(s, them, "duke", DUKE);
    giveSet(s, them, "walltown", WALLTOWN);
    upgrade(s, them, "duke", LANDMARK_A, ICON);
    upgrade(s, them, "walltown", LANDMARK_B);
    expect(apply(s, { type: "bank", player: me.id, card: BANK_CARD }).state.result).toBe(them.id);
  });

  it("§3.2 builds-win: base rules still win with three complete districts", () => {
    const { s, me } = arena(3, [BANK_CARD]);
    giveSet(s, me, "duke", DUKE);
    giveSet(s, me, "old-west-durham", OWD);
    giveSet(s, me, "walltown", WALLTOWN);
    expect(apply(s, { type: "bank", player: me.id, card: BANK_CARD }).state.result).toBe(me.id);
  });
});

function gameWith(r: ReturnType<typeof rules>): GameState {
  return game(3, r);
}
