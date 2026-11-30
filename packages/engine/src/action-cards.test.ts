import { describe, expect, it } from "vitest";
import { apply, arena, current, game, giveSet, next, place } from "./test-content";
import { applyMove, legalMoves } from "./turn";
import type { GameState, Move, PlayerState } from "./types";

/**
 * SPEC §4.5 audit: what each action card does to the state, including the cases it must refuse.
 * The tests in steals.test.ts, actions-basic.test.ts, appeal.test.ts and rent.test.ts cover the
 * main path of each card; this file covers the gaps: negative cases, wilds, upgrades, wins.
 */

type PlayAction = Extract<Move, { type: "playAction" }>;
const plays = (s: GameState, player: string, card: string) =>
  legalMoves(s, player).filter((m): m is PlayAction => m.type === "playAction" && m.card === card);
const owner = (s: GameState, id: string) => s.players.find((p) => p.id === id) as PlayerState;
const props = (p: PlayerState) => p.tableau.flatMap((t) => t.cards);

describe("Buyout (§4.5)", () => {
  it("§4.5 Buyout never offers your own properties", () => {
    const { s, me, them } = arena(3, ["buyout:1:1"]);
    giveSet(s, me, "duke", ["erwin-rd:1:1"]);
    giveSet(s, them, "hayti", ["lawson-st:1:1"]);
    expect(plays(s, me.id, "buyout:1:1").map((m) => m.take)).toEqual(["lawson-st:1:1"]);
  });

  it("§4.5 Buyout has no move when no other player has an incomplete set", () => {
    const { s, me, them } = arena(3, ["buyout:1:1"]);
    giveSet(s, me, "duke", ["erwin-rd:1:1"]);
    giveSet(s, them, "old-west-durham", ["ninth-st:1:1", "hillsborough-rd:1:1"]); // complete
    expect(plays(s, me.id, "buyout:1:1")).toEqual([]);
  });

  it("§4.5 Buyout rejects a property the target does not own", () => {
    const { s, me, them } = arena(3, ["buyout:1:1"]);
    giveSet(s, me, "duke", ["erwin-rd:1:1"]);
    giveSet(s, them, "hayti", ["lawson-st:1:1"]);
    const stealOwn: Move = {
      type: "playAction",
      player: me.id,
      card: "buyout:1:1",
      target: them.id,
      take: "erwin-rd:1:1",
    };
    expect(applyMove(s, stealOwn).ok).toBe(false);
  });

  it("§4.5 Buyout of a wild pays the wild's value and the wild joins the attacker's set", () => {
    const { s, me, them } = arena(3, ["buyout:1:1"]);
    giveSet(s, them, "east-durham", ["angier-ave:1:1", "wild-east-durham-hayti:1:1"]);
    giveSet(s, me, "east-durham", ["driver-st:1:1"]);
    place(s, ["cash-5:1:1", "cash-1:1:1"], me.bank);
    const { state } = apply(s, {
      type: "playAction",
      player: me.id,
      card: "buyout:1:1",
      target: them.id,
      take: "wild-east-durham-hayti:1:1",
    });
    expect(owner(state, me.id).tableau).toEqual([
      { district: "east-durham", cards: ["driver-st:1:1", "wild-east-durham-hayti:1:1"] },
    ]);
    expect(owner(state, them.id).tableau).toEqual([
      { district: "east-durham", cards: ["angier-ave:1:1"] },
    ]);
    expect(state.pending).toEqual([{ type: "debt", debtor: me.id, creditor: them.id, amount: 2 }]);
  });

  it("§4.5 Buyout leaves the target with no empty set", () => {
    const { s, me, them } = arena(3, ["buyout:1:1"]);
    giveSet(s, them, "hayti", ["lawson-st:1:1"]);
    place(s, ["cash-5:1:1", "cash-1:1:1"], me.bank);
    const { state } = apply(s, {
      type: "playAction",
      player: me.id,
      card: "buyout:1:1",
      target: them.id,
      take: "lawson-st:1:1",
    });
    expect(owner(state, them.id).tableau).toEqual([]);
  });
});

describe("Swap Meet (§4.5)", () => {
  it("§4.5 Swap Meet is not offered when you have no incomplete set to give from", () => {
    const { s, me, them } = arena(3, ["swap-meet:1:1"]);
    giveSet(s, them, "duke", ["erwin-rd:1:1"]);
    giveSet(s, me, "old-west-durham", ["ninth-st:1:1", "hillsborough-rd:1:1"]); // complete
    expect(plays(s, me.id, "swap-meet:1:1")).toEqual([]);
  });

  it("§4.5 Swap Meet rejects giving a property you do not own", () => {
    const { s, me, them } = arena(3, ["swap-meet:1:1"]);
    giveSet(s, them, "duke", ["erwin-rd:1:1", "west-campus:1:1"]);
    giveSet(s, me, "rtp", ["southpoint:1:1"]);
    const bad: Move = {
      type: "playAction",
      player: me.id,
      card: "swap-meet:1:1",
      target: them.id,
      take: "erwin-rd:1:1",
      give: "west-campus:1:1", // theirs, not mine
    };
    expect(applyMove(s, bad).ok).toBe(false);
  });

  it("§4.5 Swap Meet puts the received property into a matching incomplete set", () => {
    const { s, me, them } = arena(3, ["swap-meet:1:1"]);
    giveSet(s, me, "duke", ["west-campus:1:1"]);
    giveSet(s, me, "rtp", ["southpoint:1:1"]);
    giveSet(s, them, "duke", ["erwin-rd:1:1"]);
    const { state } = apply(s, {
      type: "playAction",
      player: me.id,
      card: "swap-meet:1:1",
      target: them.id,
      take: "erwin-rd:1:1",
      give: "southpoint:1:1",
    });
    expect(owner(state, me.id).tableau).toEqual([
      { district: "duke", cards: ["west-campus:1:1", "erwin-rd:1:1"] },
    ]);
    expect(owner(state, them.id).tableau).toEqual(
      [
        { district: "duke", cards: [] },
        { district: "rtp", cards: ["southpoint:1:1"] },
      ].filter((x) => x.cards.length > 0),
    );
  });

  it("§4.5 Swap Meet moves exactly two cards and changes nothing else", () => {
    const { s, me, them } = arena(3, ["swap-meet:1:1"]);
    giveSet(s, me, "duke", ["west-campus:1:1"]);
    giveSet(s, me, "rtp", ["southpoint:1:1"]);
    giveSet(s, them, "duke", ["erwin-rd:1:1"]);
    giveSet(s, them, "hayti", ["lawson-st:1:1"]);
    place(s, ["cash-3:1:1"], them.bank);
    const before = JSON.parse(JSON.stringify(s)) as GameState;
    const { state } = apply(s, {
      type: "playAction",
      player: me.id,
      card: "swap-meet:1:1",
      target: them.id,
      take: "erwin-rd:1:1",
      give: "southpoint:1:1",
    });
    expect(props(owner(state, me.id)).sort()).toEqual(["erwin-rd:1:1", "west-campus:1:1"]);
    expect(props(owner(state, them.id)).sort()).toEqual(["lawson-st:1:1", "southpoint:1:1"]);
    expect(owner(state, them.id).bank).toEqual(owner(before, them.id).bank);
    expect(state.pending).toEqual([]);
  });
});

describe("Hostile Takeover (§4.5)", () => {
  const take = (me: PlayerState, them: PlayerState, district: string): Move => ({
    type: "playAction",
    player: me.id,
    card: "hostile-takeover:1:1",
    target: them.id,
    district,
  });

  it("§4.5 Hostile Takeover takes the district's upgrades with it", () => {
    const { s, me, them } = arena(3, ["hostile-takeover:1:1"]);
    giveSet(s, them, "old-west-durham", ["ninth-st:1:1", "hillsborough-rd:1:1"]);
    place(s, ["carolina-theatre:1:1", "dpac:1:1"], []);
    Object.assign(them.tableau[0] ?? {}, { landmark: "carolina-theatre:1:1", icon: "dpac:1:1" });
    const { state } = apply(s, take(me, them, "old-west-durham"));
    expect(owner(state, me.id).tableau).toEqual([
      {
        district: "old-west-durham",
        cards: ["ninth-st:1:1", "hillsborough-rd:1:1"],
        landmark: "carolina-theatre:1:1",
        icon: "dpac:1:1",
      },
    ]);
    expect(owner(state, them.id).tableau).toEqual([]);
    expect(owner(state, them.id).bank).toEqual([]); // nothing was cashed out
  });

  it("§4.5 Hostile Takeover is not offered when nobody has a complete district", () => {
    const { s, me, them } = arena(3, ["hostile-takeover:1:1"]);
    giveSet(s, them, "duke", ["erwin-rd:1:1"]);
    giveSet(s, me, "old-west-durham", ["ninth-st:1:1", "hillsborough-rd:1:1"]); // mine: not a target
    expect(plays(s, me.id, "hostile-takeover:1:1")).toEqual([]);
  });

  it("§4.5 Hostile Takeover rejects a district the target does not hold", () => {
    const { s, me, them } = arena(3, ["hostile-takeover:1:1"]);
    giveSet(s, them, "old-west-durham", ["ninth-st:1:1", "hillsborough-rd:1:1"]);
    expect(applyMove(s, take(me, them, "walltown")).ok).toBe(false);
  });

  it("§4.5 Hostile Takeover can finish the game for the attacker", () => {
    const { s, me, them } = arena(3, ["hostile-takeover:1:1"]);
    giveSet(s, me, "old-west-durham", ["ninth-st:1:1", "hillsborough-rd:1:1"]);
    giveSet(s, me, "walltown", ["onslow-st:1:1", "berkeley-st:1:1"]);
    giveSet(s, them, "rtp", ["research-triangle-park:1:1", "southpoint:1:1"]);
    const { state } = apply(s, take(me, them, "rtp"));
    expect(state.phase).toBe("gameOver");
    expect(state.result).toBe(me.id);
  });

  it("§4.5 Hostile Takeover costs the card and two plays even when the target cannot be hurt more", () => {
    const { s, me, them } = arena(3, ["hostile-takeover:1:1"]);
    giveSet(s, them, "rtp", ["research-triangle-park:1:1", "southpoint:1:1"]);
    const { state } = apply(s, take(me, them, "rtp"));
    expect(state.discard).toContain("hostile-takeover:1:1");
    expect(state.playsRemaining).toBe(s.playsRemaining - 2);
  });
});

describe("Assessment (§4.5)", () => {
  it("§4.5 Assessment on a target with no properties charges nothing", () => {
    const { s, me, them } = arena(3, ["assessment:1:1"]);
    place(s, ["cash-10:1:1"], them.bank); // cash is not a property
    const { state } = apply(s, {
      type: "playAction",
      player: me.id,
      card: "assessment:1:1",
      target: them.id,
    });
    expect(state.pending).toEqual([]);
    expect(owner(state, them.id).bank).toEqual(["cash-10:1:1"]);
  });

  it("§4.5 Assessment counts wilds and properties in every set, not upgrades", () => {
    const { s, me, them } = arena(3, ["assessment:1:1"]);
    giveSet(s, them, "east-durham", ["angier-ave:1:1", "wild-east-durham-hayti:1:1"]);
    giveSet(s, them, "rtp", ["research-triangle-park:1:1", "southpoint:1:1"]);
    place(s, ["carolina-theatre:1:1"], []);
    Object.assign(them.tableau[1] ?? {}, { landmark: "carolina-theatre:1:1" });
    place(s, ["cash-10:1:1"], them.bank);
    const { state } = apply(s, {
      type: "playAction",
      player: me.id,
      card: "assessment:1:1",
      target: them.id,
    });
    expect(state.pending).toEqual([{ type: "debt", debtor: them.id, creditor: me.id, amount: 4 }]);
  });
});

describe("Walk-Off Win (§4.5)", () => {
  it("§4.5 Walk-Off Win draws 2, uses one play and goes to the discard pile", () => {
    const { s, me } = arena(3, ["walk-off-win:1:1"]);
    const { state } = apply(s, { type: "playAction", player: me.id, card: "walk-off-win:1:1" });
    expect(owner(state, me.id).hand).toHaveLength(2);
    expect(state.discard).toContain("walk-off-win:1:1");
    expect(state.playsRemaining).toBe(s.playsRemaining - 1);
  });
});

describe("Appeal against steals (§3.6)", () => {
  it.each([
    ["Swap Meet", "swap-meet:1:1"],
    ["Hostile Takeover", "hostile-takeover:1:1"],
  ])("§3.6 an Appealed %s moves nothing but still spends the card", (_n, card) => {
    const { s, me, them } = arena(3, [card], ["appeal:1:1"]);
    giveSet(s, them, "rtp", ["research-triangle-park:1:1", "southpoint:1:1"]);
    giveSet(s, them, "duke", ["west-campus:1:1"]); // incomplete: what Swap Meet may take
    giveSet(s, me, "duke", ["erwin-rd:1:1"]);
    const move: PlayAction =
      card === "swap-meet:1:1"
        ? {
            type: "playAction",
            player: me.id,
            card,
            target: them.id,
            take: "west-campus:1:1",
            give: "erwin-rd:1:1",
          }
        : { type: "playAction", player: me.id, card, target: them.id, district: "rtp" };
    let { state } = apply(s, move);
    state = apply(state, { type: "respond", player: them.id, appeal: "appeal:1:1" }).state;
    expect(owner(state, them.id).tableau).toEqual(owner(s, them.id).tableau);
    expect(owner(state, me.id).tableau).toEqual(owner(s, me.id).tableau);
    expect(state.discard).toEqual(expect.arrayContaining([card, "appeal:1:1"]));
  });

  it("§3.6 Appeal is not playable as an action on your own turn", () => {
    const { s, me } = arena(3, ["appeal:1:1"]);
    expect(plays(s, me.id, "appeal:1:1")).toEqual([]);
  });
});

describe("Rent Hike (§4.5)", () => {
  it("§4.5 Rent Hike is not playable on its own", () => {
    const { s, me } = arena(3, ["rent-hike:1:1"]);
    expect(plays(s, me.id, "rent-hike:1:1")).toEqual([]);
  });

  it("§4.5 an Appealed hiked rent still spends the rent card, the Rent Hike and two plays", () => {
    const { s, me, them } = arena(3, ["rent-downtown-duke:1:1", "rent-hike:1:1"], ["appeal:1:1"]);
    giveSet(s, me, "duke", ["erwin-rd:1:1"]);
    let { state } = apply(s, {
      type: "playRent",
      player: me.id,
      card: "rent-downtown-duke:1:1",
      district: "duke",
      hike: "rent-hike:1:1",
    });
    state = apply(state, { type: "respond", player: them.id, appeal: "appeal:1:1" }).state;
    expect(state.discard).toEqual(
      expect.arrayContaining(["rent-downtown-duke:1:1", "rent-hike:1:1"]),
    );
    expect(state.playsRemaining).toBe(s.playsRemaining - 2);
  });
});

describe("Construction Delay (§4.5)", () => {
  it("§4.5 Construction Delay never offers yourself as a target", () => {
    const s = game(3);
    const me = current(s);
    place(s, ["construction-delay:1:1"], me.hand);
    expect(plays(s, me.id, "construction-delay:1:1").map((m) => m.target)).not.toContain(me.id);
    expect(plays(s, me.id, "construction-delay:1:1").map((m) => m.target)).toContain(next(s).id);
  });
});
