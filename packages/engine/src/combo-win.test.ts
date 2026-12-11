import { describe, expect, it } from "vitest";
import { rentFor } from "./rent";
import { apply, arena, game, giveSet, rules } from "./test-content";
import { builds, legalMoves } from "./turn";
import type { GameState, PlayerState } from "./types";
import { removeOwned } from "./util";

const DUKE = ["west-campus:1:1", "east-campus:1:1", "erwin-rd:1:1"];
const OWD = ["ninth-st:1:1", "hillsborough-rd:1:1"];
const WALLTOWN = ["onslow-st:1:1", "berkeley-st:1:1"];
const RTP = ["research-triangle-park:1:1", "southpoint:1:1"];
const EAST = ["angier-ave:1:1", "driver-st:1:1", "holloway-st:1:1"];
const [L1, L2, L3] = ["golden-belt:1:1", "carolina-theatre:1:1", "durham-central-park:1:1"];
const [I1, I2] = ["dpac:1:1", "dbap:1:1"];
const BANK_CARD = "cash-1:1:1";
const comboRules = () =>
  rules({ "win.require": "total", "win.total": 5, "upgrades.onIncomplete": true });
const gameWith = (r = comboRules()): GameState => game(3, r);

/** Puts upgrades straight onto the first set of `district`, taking them out of the deck. */
function upgrade(s: GameState, p: PlayerState, district: string, landmark?: string, icon?: string) {
  const set = p.tableau.find((t) => t.district === district);
  for (const card of [landmark, icon]) if (card) s.deck.splice(s.deck.indexOf(card), 1);
  if (set && landmark) set.landmark = landmark;
  if (set && icon) set.icon = icon;
}
const upgradeMoves = (s: GameState, id: string) =>
  legalMoves(s, id).flatMap((m) => (m.type === "playUpgrade" ? [[m.card, m.district]] : []));
const winner = (s: GameState, id: string) =>
  apply(s, { type: "bank", player: id, card: BANK_CARD }).state.result;

describe("combo-win variant (§5)", () => {
  it("§3.2 combo-win: four total do not win", () => {
    const { s, me } = arena(3, [BANK_CARD], [], gameWith());
    giveSet(s, me, "duke", DUKE);
    giveSet(s, me, "walltown", WALLTOWN);
    upgrade(s, me, "duke", L1, I1); // 2 districts + 2 builds
    expect(winner(s, me.id)).toBeNull();
  });

  it("§3.2 combo-win: three builds and two districts win", () => {
    const { s, me } = arena(3, [BANK_CARD], [], gameWith());
    giveSet(s, me, "duke", DUKE);
    giveSet(s, me, "walltown", WALLTOWN);
    upgrade(s, me, "duke", L1, I1);
    upgrade(s, me, "walltown", L2);
    expect(winner(s, me.id)).toBe(me.id);
  });

  it("§3.2 combo-win: five districts win", () => {
    const { s, me } = arena(3, [BANK_CARD], [], gameWith());
    giveSet(s, me, "duke", DUKE);
    giveSet(s, me, "walltown", WALLTOWN);
    giveSet(s, me, "old-west-durham", OWD);
    giveSet(s, me, "rtp", RTP);
    expect(winner(s, me.id)).toBeNull(); // four
    giveSet(s, me, "east-durham", EAST);
    expect(winner(s, me.id)).toBe(me.id);
  });

  it("§3.2 combo-win: five builds win", () => {
    const { s, me } = arena(3, [BANK_CARD], [], gameWith());
    giveSet(s, me, "duke", DUKE.slice(0, 1));
    giveSet(s, me, "walltown", WALLTOWN.slice(0, 1));
    giveSet(s, me, "old-west-durham", OWD.slice(0, 1));
    upgrade(s, me, "duke", L1, I1);
    upgrade(s, me, "walltown", L2, I2);
    expect(builds(s, me.id, true)).toBe(4);
    expect(winner(s, me.id)).toBeNull();
    upgrade(s, me, "old-west-durham", L3);
    expect(builds(s, me.id, true)).toBe(5);
    expect(winner(s, me.id)).toBe(me.id);
  });

  it("§3.2 combo-win: win during another player's turn", () => {
    const { s, me, them } = arena(3, [BANK_CARD], [], gameWith());
    giveSet(s, them, "duke", DUKE);
    giveSet(s, them, "walltown", WALLTOWN);
    upgrade(s, them, "duke", L1, I1);
    upgrade(s, them, "walltown", L2);
    expect(winner(s, me.id)).toBe(them.id);
  });

  it("§3.2 combo-win: base rules are unchanged", () => {
    const { s, me } = arena(3, [BANK_CARD]);
    giveSet(s, me, "duke", DUKE);
    giveSet(s, me, "walltown", WALLTOWN);
    upgrade(s, me, "duke", L1, I1);
    upgrade(s, me, "walltown", L2);
    expect(winner(s, me.id)).toBeNull();
  });

  it("§4.3 combo-win: a Landmark can go on an incomplete set, and base refuses", () => {
    const on = arena(3, [L1], [], gameWith());
    giveSet(on.s, on.me, "duke", DUKE.slice(0, 1));
    expect(upgradeMoves(on.s, on.me.id)).toEqual([[L1, "duke"]]);
    const off = arena(3, [L1]);
    giveSet(off.s, off.me, "duke", DUKE.slice(0, 1));
    expect(upgradeMoves(off.s, off.me.id)).toEqual([]);
  });

  it("§4.3 combo-win: an Icon needs a Landmark", () => {
    const { s, me } = arena(3, [I1], [], gameWith());
    giveSet(s, me, "duke", DUKE.slice(0, 1));
    expect(upgradeMoves(s, me.id)).toEqual([]);
    upgrade(s, me, "duke", L1);
    expect(upgradeMoves(s, me.id)).toEqual([[I1, "duke"]]);
  });

  it("§3.5 combo-win: upgrades stay when a set stops being complete", () => {
    const { s, me } = arena(3, [], [], gameWith());
    giveSet(s, me, "duke", DUKE);
    upgrade(s, me, "duke", L1, I1);
    removeOwned(s, me, "erwin-rd:1:1");
    expect(me.tableau[0]).toMatchObject({ landmark: L1, icon: I1 });
    expect(me.bank).toEqual([]);
    expect(builds(s, me.id, true)).toBe(2);
  });

  it("§3.5 combo-win: upgrades go to the bank when the set is emptied", () => {
    const { s, me } = arena(3, [], [], gameWith());
    giveSet(s, me, "duke", DUKE.slice(0, 1));
    upgrade(s, me, "duke", L1, I1);
    removeOwned(s, me, DUKE[0] as string);
    expect(me.tableau).toEqual([]);
    expect(me.bank).toEqual([L1, I1]);
  });

  it("§3.5 combo-win: rent bonus only on complete sets", () => {
    const { s, me } = arena(3, [], [], gameWith());
    giveSet(s, me, "duke", DUKE);
    upgrade(s, me, "duke", L1, I1);
    expect(rentFor(s, me.id, "duke")).toBe(15);
    removeOwned(s, me, "erwin-rd:1:1");
    expect(rentFor(s, me.id, "duke")).toBe(5); // two cards, upgrades kept but no bonus
  });
});

describe("combo-win builds and Hostile Takeover (§4.5)", () => {
  it("§4.5 combo-win: a taken district's builds count for the taker, not the victim", () => {
    const { s, me, them } = arena(3, ["hostile-takeover:1:1"], [], gameWith());
    giveSet(s, them, "duke", DUKE);
    upgrade(s, them, "duke", L1, I1);
    expect(builds(s, them.id, true)).toBe(2);
    const { state } = apply(s, {
      type: "playAction",
      player: me.id,
      card: "hostile-takeover:1:1",
      target: them.id,
      district: "duke",
    });
    expect(builds(state, me.id, true)).toBe(2);
    expect(builds(state, them.id, true)).toBe(0);
  });
});

describe("combo-win totals by player count (§3.2)", () => {
  const byCount = () =>
    rules({
      "win.require": "total",
      "win.total": 7,
      "win.totalByPlayers": [{ players: [7, 10], total: 5 }],
      "upgrades.onIncomplete": true,
    });
  const give = (s: GameState, me: PlayerState, districts: number) => {
    const sets = [DUKE, WALLTOWN, OWD, RTP, EAST];
    ["duke", "walltown", "old-west-durham", "rtp", "east-durham"]
      .slice(0, districts)
      .forEach((d, i) => {
        giveSet(s, me, d, sets[i] ?? []);
      });
  };

  it("§3.2 combo-win: 7 total wins at 4 players", () => {
    const { s, me } = arena(4, [BANK_CARD], [], game(4, byCount()));
    give(s, me, 5);
    upgrade(s, me, "duke", L1, I1); // 5 districts + 2 builds = 7
    expect(winner(s, me.id)).toBe(me.id);
  });

  it("§3.2 combo-win: 6 total do not win at 4 players", () => {
    const { s, me } = arena(4, [BANK_CARD], [], game(4, byCount()));
    give(s, me, 5);
    upgrade(s, me, "duke", L1); // 6
    expect(winner(s, me.id)).toBeNull();
  });

  it("§3.2 combo-win: the 7–10 player total", () => {
    const { s, me } = arena(8, [BANK_CARD], [], game(8, byCount()));
    give(s, me, 5); // 5 districts = 5 total
    expect(winner(s, me.id)).toBe(me.id);
  });
});
