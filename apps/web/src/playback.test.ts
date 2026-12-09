import { describe, expect, it } from "vitest";
import type { Context } from "./describe-event";
import {
  type Action,
  beatDelay,
  beatsFor,
  CAP_MS,
  changesBetween,
  type Item,
  initial,
  type Playback,
  type Speed,
  step,
} from "./playback";
import { setOf, table } from "./test-dom";
import type { HistoryEntry, StateMessage } from "./types";

const ctx: Context = {
  viewer: "p1",
  playerName: (p) => `Player ${p.slice(1)}`,
  card: () => undefined,
  districtName: (d) => d,
};
const entry = (seat: number, event: HistoryEntry["event"], seq = 0): HistoryEntry => ({
  seq,
  turn: 1,
  round: 1,
  seat,
  event,
});
const game = (turn: number, entries: HistoryEntry[] = []): StateMessage => {
  const { view, moves } = table(() => {});
  return {
    type: "state",
    view: { ...view, turn },
    legal: moves,
    entries,
    awaiting: null,
    clockSeconds: null,
  };
};
const item = (turn: number, beats: number, ms = 1000): Item => ({
  game: game(turn),
  beats: Array.from({ length: beats }, (_, i) => ({ kind: "property", caption: `b${i}`, ms })),
});
const run = (s: Playback, ...actions: Action[]) => actions.reduce(step, s);
const start = (speed: Speed = "normal") => initial(game(1), speed);

describe("beatsFor (#99)", () => {
  it("shows other seats' plays, each kind in its own way, and never your own", () => {
    const beats = beatsFor(
      [
        entry(1, { type: "cardsDrawn", player: "p2", count: 2 }),
        entry(1, { type: "banked", player: "p2", card: "cash-3:1:1" }),
        entry(1, { type: "propertyPlayed", player: "p2", card: "erwin-rd:1:1" }),
        entry(1, { type: "actionPlayed", player: "p2", card: "buyout:1:1", target: "p1" }),
        entry(0, { type: "banked", player: "p1", card: "cash-1:1:1" }),
      ],
      0,
      ctx,
    );
    expect(beats.map((b) => b.kind)).toEqual(["draw", "bank", "property", "action"]);
    expect(beats[3]?.caption).toBe("Player 2 played Buyout on you");
    expect(beats[3]?.card).toBe("buyout:1:1");
    expect(beats[0]?.card).toBeUndefined();
  });

  it("a steal shows the stolen card, and rent shows the rent card before the payment", () => {
    const beats = beatsFor(
      [
        entry(1, {
          type: "rentCharged",
          player: "p2",
          card: "rent-1:1:1",
          district: "hayti",
          amount: 4,
          debtors: ["p1"],
        }),
        entry(1, { type: "paid", debtor: "p1", creditor: "p2", cards: ["cash-3:1:1"] }),
        entry(1, {
          type: "actionResolved",
          attacker: "p2",
          target: "p1",
          card: "buyout:1:1",
          cancelled: false,
          effect: { kind: "buyout", take: "erwin-rd:1:1" },
        }),
      ],
      0,
      ctx,
    );
    expect(beats.map((b) => [b.kind, b.card])).toEqual([
      ["action", "rent-1:1:1"],
      ["pay", "cash-3:1:1"],
      ["steal", "erwin-rd:1:1"],
    ]);
  });
});

describe("changesBetween (#99)", () => {
  it("names the sets and banks that gained or lost a card", () => {
    const before = table(({ p2, take }) => {
      p2.tableau = [setOf("duke", take(["erwin-rd:1:1"]))];
    }).view;
    const after = table(({ p2, take }) => {
      p2.tableau = [setOf("duke", take(["erwin-rd:1:1", "duke-chapel:1:1"]))];
      p2.bank = take(["cash-1:1:1"]);
    }).view;
    expect(changesBetween(before, after)).toEqual(["p2:erwin-rd:1:1", "p2:bank"]);
    // A set that shrinks lights its own chip; one that vanishes (stolen whole) marks the player.
    expect(changesBetween(after, before)).toEqual(["p2:erwin-rd:1:1", "p2:bank"]);
    const gone = table(() => {}).view;
    expect(changesBetween(before, gone)).toEqual(["p2:sets"]);
  });
});

describe("playback queue (#99)", () => {
  it("shows items in order, one beat at a time, and the board only moves after the last beat", () => {
    const a = item(2, 2);
    const b = item(2, 1);
    let s = run(start(), { type: "enqueue", item: a }, { type: "enqueue", item: b });
    expect(s.shown.view.turn).toBe(1);
    expect(s.queue).toEqual([a, b]);
    s = step(s, { type: "tick" });
    expect(s.beat).toBe(1);
    expect(s.shown.view.turn).toBe(1);
    s = step(s, { type: "tick" });
    expect(s.shown).toBe(a.game);
    expect(s.queue).toEqual([b]);
    s = step(s, { type: "tick" });
    expect(s.shown).toBe(b.game);
    expect(s.queue).toEqual([]);
  });

  it("an item with nothing to watch (your own move) is shown at once, but never ahead of the queue", () => {
    const own = item(2, 0);
    expect(run(start(), { type: "enqueue", item: own }).shown).toBe(own.game);
    const watched = item(2, 1);
    const s = run(start(), { type: "enqueue", item: watched }, { type: "enqueue", item: own });
    expect(s.shown.view.turn).toBe(1);
    expect(step(s, { type: "tick" }).shown).toBe(own.game);
  });

  it("speed up finishes the playing item and the rest of that turn, then the next turn plays normally", () => {
    const s = run(
      start(),
      { type: "enqueue", item: item(2, 3) },
      { type: "enqueue", item: item(2, 2) },
      { type: "enqueue", item: item(3, 2) },
      { type: "skip" },
    );
    expect(s.shown.view.turn).toBe(2);
    expect(s.queue).toHaveLength(1);
    expect(s.beat).toBe(0);
    const later = step(s, { type: "enqueue", item: item(3, 1) });
    expect(later.queue).toHaveLength(2);
  });

  it("speed up also shows items of that turn that arrive afterwards", () => {
    let s = run(start(), { type: "enqueue", item: item(2, 2) }, { type: "skip" });
    expect(s.queue).toEqual([]);
    s = step(s, { type: "enqueue", item: item(2, 2) });
    expect(s.queue).toEqual([]);
  });

  it("Fast shows no delays, and stays on", () => {
    const s = run(
      start("fast"),
      { type: "enqueue", item: item(2, 3) },
      { type: "enqueue", item: item(3, 3) },
    );
    expect(s.queue).toEqual([]);
    expect(s.shown.view.turn).toBe(3);
    expect(s.speed).toBe("fast");
    // Switching to Fast mid-show flushes what is queued.
    const mid = run(
      start(),
      { type: "enqueue", item: item(2, 3) },
      { type: "speed", speed: "fast" },
    );
    expect(mid.queue).toEqual([]);
  });

  it("beat lengths follow the speed: Normal rests a card for at least a second, Slow longer, Fast none", () => {
    const queued = (speed: Speed) => run(start(speed), { type: "enqueue", item: item(2, 1, 1200) });
    expect(beatDelay(queued("normal"))).toBeGreaterThanOrEqual(1000);
    expect(beatDelay(queued("slow"))).toBeGreaterThan(beatDelay(queued("normal")));
    expect(beatDelay({ ...queued("normal"), speed: "fast" })).toBe(0);
  });

  it("a whole backlog is shown in no more than the cap at Normal", () => {
    let s = start();
    for (let i = 0; i < 6; i++) s = step(s, { type: "enqueue", item: item(2 + i, 4, 1800) });
    let total = 0;
    while (s.queue.length > 0) {
      total += beatDelay(s);
      s = step(s, { type: "tick" });
    }
    expect(total).toBeLessThanOrEqual(CAP_MS + 30);
  });

  it("step through waits for a click after another player's turn", () => {
    let s = run(
      start("step"),
      { type: "enqueue", item: item(2, 1) },
      { type: "enqueue", item: item(3, 1) },
    );
    expect(s.hold).toBe(false);
    s = step(s, { type: "tick" });
    expect(s.shown.view.turn).toBe(2);
    expect(s.hold).toBe(true);
    s = step(s, { type: "resume" });
    expect(s.hold).toBe(false);
    expect(step(s, { type: "tick" }).shown.view.turn).toBe(3);
  });
});
