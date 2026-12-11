import type { Move } from "@bull-city-blocks/engine";
import { describe, expect, it } from "vitest";
import type { Outgoing } from "./messages";
import { PLAYBACK_ALLOWANCE_SECONDS, Room } from "./room";
import { join, last, newRoom, options, to } from "./test-setup";

describe("Room lobby", () => {
  it("the first player to join is host, and seats are limited to 10", () => {
    const room = newRoom();
    const host = join(room, "Ana");
    expect(to(host.out, 0)[0]).toEqual({ type: "joined", seat: 0, token: "id-1", host: true });
    for (let i = 1; i < 10; i++) expect(join(room, `P${i}`).seat).toBe(i);
    expect(room.connect("Eleven")).toEqual({ error: "the room is full" });
  });

  it("only the host may configure, add bots or start, and a game needs 2 seats", () => {
    const room = newRoom();
    join(room, "Ana");
    expect(last(room.handle(0, { type: "start" }), 0, "error")?.reason).toMatch(/need 2/);
    join(room, "Ben");
    for (const msg of [
      { type: "start" },
      { type: "addBot", bot: "greedy" },
      { type: "configure", clock: true },
    ] as const) {
      expect(last(room.handle(1, msg), 1, "error")?.reason).toBe("only the host can do that");
    }
    expect(room.lobby().seats).toHaveLength(2);
  });

  it("bot seats can be added and removed; human seats can't be removed", () => {
    const room = newRoom();
    join(room, "Ana");
    room.handle(0, { type: "addBot", bot: "greedy" });
    room.handle(0, { type: "addBot", bot: "random" });
    expect(room.lobby().seats.map((s) => s.bot ?? "human")).toEqual(["human", "greedy", "random"]);
    room.handle(0, { type: "removeSeat", seat: 1 });
    expect(room.lobby().seats.map((s) => s.bot ?? "human")).toEqual(["human", "random"]);
    expect(last(room.handle(0, { type: "removeSeat", seat: 0 }), 0, "error")?.reason).toMatch(
      /only bot seats/,
    );
  });

  it("addBot validates skill", () => {
    const room = newRoom();
    join(room, "Ana");
    for (const skill of [0, 11, 2.5, Number.NaN, "5" as unknown as number, -3]) {
      const out = room.handle(0, { type: "addBot", bot: "adjustable", skill });
      expect(last(out, 0, "error")?.reason).toMatch(/skill/);
    }
    expect(room.lobby().seats).toHaveLength(1);
    room.handle(0, { type: "addBot", bot: "adjustable", skill: 1 });
    room.handle(0, { type: "addBot", bot: "adjustable", skill: 10 });
    room.handle(0, { type: "addBot", bot: "adjustable" });
    expect(room.lobby().seats.slice(1)).toMatchObject([
      { bot: "adjustable", skill: 1, name: "adjustable bot 2 (skill 1)" },
      { bot: "adjustable", skill: 10, name: "adjustable bot 3 (skill 10)" },
      { bot: "adjustable", skill: 5, name: "adjustable bot 4 (skill 5)" },
    ]);
    room.handle(0, { type: "addBot", bot: "greedy" });
    expect(room.lobby().seats[4]).not.toHaveProperty("skill");
  });

  it("a snapshot without a bot skill restores", () => {
    const room = newRoom();
    join(room, "Ana");
    room.handle(0, { type: "addBot", bot: "greedy" });
    room.handle(0, { type: "addBot", bot: "adjustable", skill: 7 });
    const saved = JSON.parse(JSON.stringify(room.snapshot()));
    for (const seat of saved.seats) delete seat.skill; // as saved before skills existed
    const restored = Room.restore({ ...options, makeId: () => "id-x" }, saved);
    expect(restored.lobby().seats.map((s) => s.skill)).toEqual([undefined, undefined, undefined]);
    restored.handle(0, { type: "start" });
    for (let i = 0; i < 400 && restored.botToMove(); i++) restored.stepBot(); // the bots still play
    expect(restored.lobby().started).toBe(true);
    // A snapshot that has them keeps them.
    const again = Room.restore(
      { ...options, makeId: () => "id-y" },
      JSON.parse(JSON.stringify(room.snapshot())),
    );
    expect(again.lobby().seats[2]?.skill).toBe(7);
  });

  it("rejects an invalid override with the loader's error naming the path, and applies a valid one", () => {
    const room = newRoom();
    join(room, "Ana");
    const bad = room.handle(0, { type: "configure", overrides: { "hand.limitt": 5 } });
    expect(last(bad, 0, "error")?.reason).toContain("hand.limitt");
    expect(
      last(room.handle(0, { type: "configure", overrides: { "hand.limit": "five" } }), 0, "error"),
    ).toBeDefined();
    room.handle(0, { type: "configure", ruleset: "rodeo-cap-4", overrides: { "hand.limit": 5 } });
    expect(room.lobby()).toMatchObject({ ruleset: "rodeo-cap-4", overrides: { "hand.limit": 5 } });
    room.handle(0, { type: "addBot", bot: "random" });
    const state = last(room.handle(0, { type: "start" }), 0, "state");
    expect(state?.view.rules.hand.limit).toBe(5);
    expect(state?.view.rules.actions.foodTruckRodeo.maxTargets).toBe(4);
  });

  it("no new players can join once the game has started", () => {
    const room = newRoom();
    join(room, "Ana");
    join(room, "Ben");
    room.handle(0, { type: "start" });
    expect(room.connect("Late")).toEqual({ error: "the game has already started" });
  });
});

/** Plays `seat`'s first legal move from its latest state message. */
function playFirst(room: ReturnType<typeof newRoom>, seat: number, out: Outgoing[]) {
  const move = last(out, seat, "state")?.legal[0] as Move;
  return room.handle(seat, { type: "intent", move });
}

describe("Room game", () => {
  it("1 human + 3 bots play to game over, with bots acting whenever they're awaited", () => {
    const room = newRoom();
    join(room, "Ana");
    for (const bot of ["greedy", "random", "greedy"] as const)
      room.handle(0, { type: "addBot", bot });
    let out = room.handle(0, { type: "start" });
    let moves = 0;
    while (!to(out, 0).some((m) => m.type === "gameOver") && moves < 5000) {
      out = [...out, ...room.runBots()];
      if (to(out, 0).some((m) => m.type === "gameOver")) break;
      expect(room.awaitingSeat()?.seat).toBe(0); // after runBots, only the human can be awaited
      out = playFirst(room, 0, out);
      moves += 1;
    }
    expect(last(out, 0, "gameOver")).toMatchObject({ seed: "id-2" });
  });

  it("an illegal intent errors to that player only and changes nothing", () => {
    const room = newRoom();
    join(room, "Ana");
    join(room, "Ben");
    room.handle(0, { type: "start" });
    const before = room.awaitingSeat();
    const waiting = before?.seat as number;
    const other = 1 - waiting;
    const notYours = room.handle(other, {
      type: "intent",
      move: { type: "endTurn", player: `p${waiting + 1}` },
    });
    expect(notYours).toEqual([
      { seat: other, message: { type: "error", reason: "that move isn't yours" } },
    ]);
    const illegal = room.handle(other, {
      type: "intent",
      move: { type: "endTurn", player: `p${other + 1}` },
    });
    expect(illegal.map((o) => [o.seat, o.message.type])).toEqual([[other, "error"]]);
    const malformed = room.handle(waiting, {
      type: "intent",
      move: { type: "pay", player: `p${waiting + 1}` } as unknown as Move,
    });
    expect(malformed.map((o) => o.message.type)).toEqual(["error"]);
    expect(room.awaitingSeat()).toEqual(before);
  });

  it("each player's state message has only their own view and legal moves", () => {
    const room = newRoom();
    join(room, "Ana");
    join(room, "Ben");
    const out = room.handle(0, { type: "start" });
    for (const seat of [0, 1]) {
      const state = last(out, seat, "state");
      expect(state?.view.viewer).toBe(`p${seat + 1}`);
      expect(state?.view.players.find((p) => p.id !== `p${seat + 1}`)?.hand).toBeUndefined();
      const awaited = room.awaitingSeat()?.seat;
      expect(state?.legal.length === 0).toBe(awaited !== seat);
    }
  });

  it("timeout() makes the timeout move for whoever is awaited, and the clock comes from the ruleset", () => {
    const room = newRoom();
    join(room, "Ana");
    join(room, "Ben");
    room.handle(0, { type: "configure", clock: true });
    room.handle(0, { type: "start" });
    const first = room.awaitingSeat();
    expect(first?.kind).toBe("draw"); // the clock starts with the draw phase (#222)
    expect(room.clockSeconds()).toBe(90);
    room.timeout(); // §3.7: the timeout draws for an idle player
    expect(room.awaitingSeat()).toEqual({ seat: first?.seat, kind: "play" });
    room.timeout(); // then the turn ends
    const next = room.awaitingSeat();
    expect(next?.seat === first?.seat ? next?.kind : "passed").toMatch(/discard|passed/);
  });

  it("§3.7 a player who has to watch others' plays first gets extra clock time, so playback never counts against them (#99)", () => {
    const room = newRoom();
    join(room, "Ana");
    join(room, "Ben");
    room.handle(0, { type: "configure", clock: true });
    room.handle(0, { type: "start" });
    const first = room.awaitingSeat();
    room.timeout(); // the first player's draw
    room.timeout(); // the first player's turn ends; the other player is now awaited
    const next = room.awaitingSeat();
    expect(next?.seat).not.toBe(first?.seat);
    expect(room.clockSeconds()).toBe(90); // what the client shows
    expect(room.clockTimerSeconds()).toBe(90 + PLAYBACK_ALLOWANCE_SECONDS); // what the transport waits
  });

  it("a room saved mid-turn before #222 (no draw phase) restores and plays on", () => {
    const room = newRoom();
    join(room, "Ana");
    join(room, "Ben");
    room.handle(0, { type: "start" });
    room.timeout(); // draw: now in Play, as an old saved room would be
    const saved = JSON.parse(JSON.stringify(room.snapshot()));
    const restored = Room.restore({ ...options, makeId: () => "id-old" }, saved);
    expect(restored.awaitingSeat()?.kind).toBe("play");
    restored.timeout();
    expect(restored.awaitingSeat()?.kind).toBe("draw");
  });

  it("historyFor returns exactly the entries since a player's last move; a reconnect gets it automatically", () => {
    const room = newRoom();
    const ana = join(room, "Ana");
    for (const bot of ["random", "random", "random"] as const)
      room.handle(0, { type: "addBot", bot });
    let out = [...room.handle(0, { type: "start" }), ...room.runBots()];
    expect(room.awaitingSeat()?.seat).toBe(0);
    // Ana draws, then ends her turn (discarding down to the hand limit if she has to).
    room.handle(0, { type: "intent", move: { type: "draw", player: "p1" } });
    out = room.handle(0, { type: "intent", move: { type: "endTurn", player: "p1" } });
    while (room.awaitingSeat()?.seat === 0) out = playFirst(room, 0, out);
    expect(room.historyFor(0)).toEqual([]); // nothing has happened since her last move
    room.runBots(); // the three bots take their turns, until Ana is awaited again
    const history = room.historyFor(0);
    expect(history.every((e) => e.seat !== 0)).toBe(true);
    // Ascending: an event hidden from Ana (another player's private draw) can leave a gap in her seqs.
    const seqs = history.map((e) => e.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
    expect(new Set(seqs).size).toBe(seqs.length);
    // p2's turn began as part of Ana's own move (her end turn), so the recap starts with p3.
    const turns = history.flatMap((e) => (e.event.type === "turnStarted" ? [e.event.player] : []));
    expect(turns).toEqual(["p3", "p4", "p1"]);
    // Reconnecting sends the same recap without being asked.
    const token = ana.out[0]?.message.type === "joined" ? ana.out[0].message.token : "";
    const back = join(room, "Ana", token);
    expect(back.seat).toBe(0);
    expect(last(back.out, 0, "history")?.entries).toEqual(history);
    expect(last(back.out, 0, "state")?.view.viewer).toBe("p1");
  });
});

describe("Room event filter (SPEC §3.6)", () => {
  it("a player's auto-pass setting reaches only that player", () => {
    const room = newRoom();
    join(room, "Ana");
    join(room, "Ben");
    room.handle(0, { type: "start" });
    const out = room.handle(1, {
      type: "intent",
      move: { type: "setPref", player: "p2", autoPass: false },
    });
    const types = (seat: number) => last(out, seat, "state")?.entries.map((e) => e.event.type);
    expect(types(1)).toEqual(["prefSet"]);
    expect(types(0)).toEqual([]);
    expect(room.historyFor(0, 0).some((e) => e.event.type === "prefSet")).toBe(false);
    expect(room.historyFor(1, 0).some((e) => e.event.type === "prefSet")).toBe(true);
  });
});

describe("Room snapshots (#40)", () => {
  /** Ana and three bots play to the end; `cut` is when (if ever) the room is saved and rebuilt. */
  function play(cut: number | null) {
    let room = newRoom();
    join(room, "Ana");
    for (const bot of ["greedy", "random", "greedy"] as const)
      room.handle(0, { type: "addBot", bot });
    let out = room.handle(0, { type: "start" });
    for (let i = 0; i < 5000; i++) {
      if (i === cut) {
        const saved = JSON.parse(JSON.stringify(room.snapshot()));
        let n = 2; // newRoom's ids so far: the token and the seed
        room = Room.restore({ ...options, makeId: () => `id-${++n}` }, saved);
      }
      out = [...out, ...room.runBots()];
      const over = last(out, 0, "gameOver");
      if (over) return { over, history: room.historyFor(0, 0) };
      out = playFirst(room, 0, out);
    }
    throw new Error("no game over");
  }

  it("a room saved and restored mid-game plays on exactly as if it never stopped", () => {
    const straight = play(null);
    for (const cut of [1, 7, 20]) expect(play(cut)).toEqual(straight);
  });
});

describe("Room steal cards, end to end (#86)", () => {
  type Saved = ReturnType<Room["snapshot"]>;
  type Game = NonNullable<Saved["game"]>;

  /** Three humans; the current player ("me") and the next ("them") get a clean table, then `stage` runs. */
  function staged(
    stage: (g: Game, me: Game["players"][number], them: Game["players"][number]) => void,
  ) {
    const room = newRoom();
    for (const name of ["Ana", "Ben", "Cy"]) join(room, name);
    room.handle(0, { type: "start" });
    room.timeout(); // the first player's draw, so the staged turn is in Play
    const saved = JSON.parse(JSON.stringify(room.snapshot())) as Saved;
    const g = saved.game as Game;
    for (const p of g.players) {
      g.deck.push(...p.hand, ...p.bank, ...p.tableau.flatMap((t) => t.cards));
      p.hand = [];
      p.bank = [];
      p.tableau = [];
      p.delayed = false;
    }
    const at = g.players.findIndex((p) => p.id === g.currentPlayer);
    const me = g.players[at] as Game["players"][number];
    const them = g.players[(at + 1) % g.players.length] as Game["players"][number];
    stage(g, me, them);
    let n = 3;
    return {
      room: Room.restore({ ...options, makeId: () => `id-${++n}` }, saved),
      seat: at,
      game: g,
    };
  }
  /** Moves cards (from anywhere) into `to`. */
  function put(g: Game, cards: string[], to: string[]) {
    const lists = [
      g.deck,
      ...g.players.flatMap((p) => [p.hand, p.bank, ...p.tableau.map((t) => t.cards)]),
    ];
    for (const c of cards) for (const l of lists) if (l.includes(c)) l.splice(l.indexOf(c), 1);
    to.push(...cards);
  }
  it("§4.5 a Buyout played through the room moves the property and queues the attacker's payment", () => {
    const { room, seat } = staged((g, me, them) => {
      put(g, ["buyout:1:1"], me.hand);
      them.tableau.push({ district: "hayti", cards: [] });
      put(g, ["lawson-st:1:1"], them.tableau[0]?.cards as string[]);
      put(g, ["cash-5:1:1", "cash-1:1:1"], me.bank); // more than the $2 owed: the attacker chooses
    });
    const me = `p${seat + 1}`;
    const them = `p${((seat + 1) % 3) + 1}`;
    const out = room.handle(seat, {
      type: "intent",
      move: {
        type: "playAction",
        player: me,
        card: "buyout:1:1",
        target: them,
        take: "lawson-st:1:1",
      },
    });
    expect(last(out, seat, "error")).toBeUndefined();
    const view = last(out, seat, "state")?.view;
    expect(view?.players.find((p) => p.id === me)?.tableau).toEqual([
      { district: "hayti", cards: ["lawson-st:1:1"] },
    ]);
    expect(view?.players.find((p) => p.id === them)?.tableau).toEqual([]);
    expect(view?.pending).toEqual([{ type: "debt", debtor: me, creditor: them, amount: 2 }]);
  });

  it("§4.5 Swap Meet and Hostile Takeover played through the room change the tables", () => {
    const { room, seat } = staged((g, me, them) => {
      put(g, ["swap-meet:1:1", "hostile-takeover:1:1"], me.hand);
      me.tableau.push({ district: "rtp", cards: [] });
      put(g, ["southpoint:1:1"], me.tableau[0]?.cards as string[]);
      them.tableau.push(
        { district: "duke", cards: [] },
        { district: "old-west-durham", cards: [] },
      );
      put(g, ["erwin-rd:1:1"], them.tableau[0]?.cards as string[]);
      put(g, ["ninth-st:1:1", "hillsborough-rd:1:1"], them.tableau[1]?.cards as string[]);
    });
    const me = `p${seat + 1}`;
    const them = `p${((seat + 1) % 3) + 1}`;
    const swap = room.handle(seat, {
      type: "intent",
      move: {
        type: "playAction",
        player: me,
        card: "swap-meet:1:1",
        target: them,
        take: "erwin-rd:1:1",
        give: "southpoint:1:1",
      },
    });
    expect(last(swap, seat, "error")).toBeUndefined();
    const afterSwap = last(swap, seat, "state")?.view.players;
    expect(afterSwap?.find((p) => p.id === me)?.tableau).toEqual([
      { district: "duke", cards: ["erwin-rd:1:1"] },
    ]);
    expect(
      afterSwap
        ?.find((p) => p.id === them)
        ?.tableau.map((t) => t.district)
        .sort(),
    ).toEqual(["old-west-durham", "rtp"]);
    const takeover = room.handle(seat, {
      type: "intent",
      move: {
        type: "playAction",
        player: me,
        card: "hostile-takeover:1:1",
        target: them,
        district: "old-west-durham",
      },
    });
    expect(last(takeover, seat, "error")).toBeUndefined();
    const end = last(takeover, seat, "state")?.view;
    expect(end?.players.find((p) => p.id === me)?.tableau.map((t) => t.district)).toEqual([
      "duke",
      "old-west-durham",
    ]);
  });
});

describe("Room names (#218)", () => {
  const names = (room: Room) => room.lobby().seats.map((s) => s.name);

  it("a player with no name is Guest N, using the next free number", () => {
    const room = newRoom();
    join(room, "");
    join(room, "Ben");
    join(room, "  ");
    expect(names(room)).toEqual(["Guest 1", "Ben", "Guest 2"]);
  });

  it("rename updates the lobby for everyone", () => {
    const room = newRoom();
    join(room, "Ana");
    join(room, "Ben");
    const out = room.handle(1, { type: "rename", name: "Benny" });
    expect(last(out, 0, "lobby")?.lobby.seats[1]?.name).toBe("Benny");
    expect(last(out, 1, "lobby")?.lobby.seats[1]?.name).toBe("Benny");
  });

  it("rename trims and caps the name", () => {
    const room = newRoom();
    join(room, "Ana");
    room.handle(0, { type: "rename", name: "  Ana B  " });
    expect(names(room)).toEqual(["Ana B"]);
    const err = last(room.handle(0, { type: "rename", name: "x".repeat(25) }), 0, "error");
    expect(err?.reason).toMatch(/at most 24/);
    room.handle(0, { type: "rename", name: "y".repeat(24) });
    expect(names(room)).toEqual(["y".repeat(24)]);
  });

  it("an empty rename is rejected and the old name stays", () => {
    const room = newRoom();
    join(room, "Ana");
    expect(last(room.handle(0, { type: "rename", name: "   " }), 0, "error")?.reason).toMatch(
      /empty/,
    );
    expect(names(room)).toEqual(["Ana"]);
  });

  it("rename works during the game, and reconnecting keeps the seat and name", () => {
    const room = newRoom();
    const ana = join(room, "Ana");
    join(room, "Ben");
    room.handle(0, { type: "start" });
    const out = room.handle(1, { type: "rename", name: "Benny" });
    expect(last(out, 0, "lobby")?.lobby.seats[1]?.name).toBe("Benny");
    const again = join(room, "Other", "id-1");
    expect(again.seat).toBe(ana.seat);
    expect(names(room)).toEqual(["Ana", "Benny"]);
  });
});
