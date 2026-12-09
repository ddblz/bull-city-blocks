import { type Context, describeEvent } from "./describe-event";
import { setCards } from "./holdings";
import type { HistoryEntry, StateMessage, View } from "./types";

/** Playback (#99): a state message's events from other players are laid down on the client, from a queue. Pure; timers live in usePlayback. */

export type Speed = "slow" | "normal" | "fast" | "step";
export const SPEEDS: Speed[] = ["slow", "normal", "fast", "step"];
/** How much longer or shorter a beat lasts. Step through plays at Normal, then waits for a click. */
const MULT: Record<Speed, number> = { slow: 1.6, normal: 1, fast: 0, step: 1 };
/** However much is queued, it is shown in this long at Normal (the issue's limit for one bot turn). */
export const CAP_MS = 8000;

/** What a beat shows (turn, draw, bank, property, discard, action, steal, pay): a CSS class. */
export type BeatKind = string;
/** One thing to watch: a card laid face up with a caption, resting for `ms` before it takes effect. */
export interface Beat {
  kind: BeatKind;
  card?: string;
  caption: string;
  ms: number;
}

export interface Item {
  game: StateMessage;
  beats: Beat[];
}

const SIMPLE: Partial<Record<HistoryEntry["event"]["type"], [BeatKind, number]>> = {
  turnStarted: ["turn", 700],
  responded: ["turn", 600],
  autoResolved: ["turn", 600],
  cardsDrawn: ["draw", 800],
  banked: ["bank", 1200],
  propertyPlayed: ["property", 1200],
  upgradePlayed: ["property", 1200],
  wildMoved: ["property", 1200],
  discarded: ["discard", 1000],
  rentCharged: ["action", 1800],
  actionPlayed: ["action", 1800],
  paid: ["pay", 1200],
};

/** The beats for the events other seats caused; your own plays and hidden events show nothing. */
export function beatsFor(entries: HistoryEntry[], seat: number | null, ctx: Context): Beat[] {
  const beats: Beat[] = [];
  for (const { event, seat: by } of entries) {
    if (by === seat) continue;
    let made: [BeatKind, number] | undefined = SIMPLE[event.type];
    let card = "card" in event ? event.card : event.type === "paid" ? event.cards[0] : undefined;
    if (event.type === "actionResolved") {
      const { effect } = event;
      made = event.cancelled
        ? ["action", 1000]
        : effect.kind === "takeover"
          ? ["steal", 1500]
          : undefined;
      if (!event.cancelled && (effect.kind === "buyout" || effect.kind === "swap")) {
        made = ["steal", 1500];
        card = effect.take;
      }
    }
    if (made)
      beats.push({
        kind: made[0],
        ms: made[1],
        caption: describeEvent(event, ctx),
        ...(card ? { card } : {}),
      });
  }
  return beats;
}

/** What differs between two views: which sets and banks (`player:first card`, `player:bank`) changed. */
export function changesBetween(before: View | null, after: View): string[] {
  const changed: string[] = [];
  for (const p of after.players) {
    const old = before?.players.find((x) => x.id === p.id);
    if (!old) continue;
    const sig = (set: View["players"][number]["tableau"][number]) => setCards(set).join();
    const olds = new Map(old.tableau.map((s) => [s.cards[0] ?? s.district, sig(s)]));
    for (const s of p.tableau) {
      const key = s.cards[0] ?? s.district;
      if (olds.get(key) !== sig(s)) changed.push(`${p.id}:${key}`);
    }
    // A set that lost cards (or vanished) marks the player, since there may be no chip to light.
    const keys = new Set(p.tableau.map((s) => s.cards[0] ?? s.district));
    if (old.tableau.some((s) => !keys.has(s.cards[0] ?? s.district))) changed.push(`${p.id}:sets`);
    if (old.bank.join() !== p.bank.join()) changed.push(`${p.id}:bank`);
  }
  return changed;
}

export interface Playback {
  shown: StateMessage;
  seq: number;
  queue: Item[];
  beat: number;
  speed: Speed;
  /** The turn "speed up" is finishing: its items show at once. */
  rush: number | null;
  /** The turn of the last item shown, and whether it had anything to watch. */
  turn: number | null;
  watched: boolean;
  /** Step through is waiting for a click. */
  hold: boolean;
  /** Squeezes every beat so a long backlog fits the cap; it only tightens until the queue empties. */
  scale: number;
  /** Sets and banks that changed in the last move, until the next one. */
  changed: string[];
}

export type Action =
  | { type: "enqueue"; item: Item }
  | { type: "tick" }
  | { type: "skip" }
  | { type: "resume" }
  | { type: "speed"; speed: Speed };

export const lastSeq = (game: StateMessage, from = -1) => game.entries.at(-1)?.seq ?? from;

export const initial = (game: StateMessage, speed: Speed): Playback => ({
  shown: game,
  seq: lastSeq(game),
  queue: [],
  beat: 0,
  speed,
  rush: null,
  turn: game.view.turn,
  watched: false,
  hold: false,
  scale: 1,
  changed: [],
});

const commit = (s: Playback): Playback => {
  const [item, ...queue] = s.queue;
  if (!item) return s;
  return {
    ...s,
    shown: item.game,
    seq: lastSeq(item.game, s.seq),
    queue,
    beat: 0,
    turn: item.game.view.turn,
    watched: item.beats.length > 0,
    changed: changesBetween(s.shown.view, item.game.view),
  };
};

/** Shows every item at the front of the queue that has nothing to wait for; stops at one that does. */
function settle(s: Playback): Playback {
  let now = s;
  for (let head = now.queue[0]; head; head = now.queue[0]) {
    if (head.game.view.turn !== now.rush) now = { ...now, rush: null };
    const instant = head.beats.length === 0 || now.speed === "fast" || now.rush !== null;
    if (instant) {
      now = commit(now);
      continue;
    }
    const nextTurn = head.game.view.turn !== now.turn;
    return { ...now, hold: now.speed === "step" && now.watched && nextTurn };
  }
  return { ...now, hold: false };
}

/** Beats still to show, in Normal milliseconds. */
const pending = (s: Playback) =>
  s.queue
    .flatMap((item, i) => item.beats.slice(i === 0 ? s.beat : 0))
    .reduce((n, b) => n + b.ms, 0);

export function step(s: Playback, a: Action): Playback {
  const next = move(s, a);
  return { ...next, scale: next.queue.length ? Math.min(s.scale, CAP_MS / pending(next)) : 1 };
}

function move(s: Playback, a: Action): Playback {
  switch (a.type) {
    case "enqueue":
      return settle({ ...s, queue: [...s.queue, a.item] });
    case "tick": {
      const head = s.queue[0];
      if (!head) return s;
      return s.beat + 1 < head.beats.length ? { ...s, beat: s.beat + 1 } : settle(commit(s));
    }
    case "skip": {
      const head = s.queue[0];
      return head ? settle({ ...s, rush: head.game.view.turn, hold: false }) : s;
    }
    case "resume":
      return settle({ ...s, turn: s.queue[0]?.game.view.turn ?? s.turn, hold: false });
    case "speed":
      return settle({ ...s, speed: a.speed });
  }
}

/** How long the playing beat rests: its length at this speed, squeezed to fit the cap. */
export function beatDelay(s: Playback): number {
  const here = s.queue[0]?.beats[s.beat];
  return here ? Math.round(here.ms * MULT[s.speed] * Math.min(1, s.scale)) : 0;
}
