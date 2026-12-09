import { useEffect, useReducer, useRef } from "react";
import type { Context } from "./describe-event";
import { beatDelay, beatsFor, initial, SPEEDS, type Speed, step } from "./playback";
import type { StateMessage } from "./types";

const KEY = "bcb:speed";

/** The saved speed; browser storage can be missing or blocked, so any failure means Normal. */
export function savedSpeed(): Speed {
  try {
    const saved = localStorage.getItem(KEY);
    return SPEEDS.find((s) => s === saved) ?? "normal";
  } catch {
    return "normal";
  }
}

const saveSpeed = (speed: Speed) => {
  try {
    localStorage.setItem(KEY, speed);
  } catch {
    // The setting just won't survive a reload.
  }
};

/**
 * Plays each new state message back as it arrives (#99): its events from other players are laid
 * down one at a time, then the board shows the result. Returns what the board should show now.
 */
export function usePlayback(
  game: StateMessage,
  seat: number | null,
  ctxFor: (g: StateMessage) => Context,
) {
  const [s, dispatch] = useReducer(step, undefined, () => initial(game, savedSpeed()));
  const seen = useRef(game);
  const ctx = useRef(ctxFor);
  ctx.current = ctxFor;
  useEffect(() => {
    if (seen.current === game) return;
    seen.current = game;
    dispatch({
      type: "enqueue",
      item: { game, beats: beatsFor(game.entries, seat, ctx.current(game)) },
    });
  }, [game, seat]);
  const head = s.queue[0];
  const playing = head && !s.hold;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new beat is a new timer
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => dispatch({ type: "tick" }), beatDelay(s));
    return () => clearTimeout(timer);
  }, [head, s.beat, s.speed, playing]);
  return {
    ...s,
    busy: s.queue.length > 0,
    beatNow: head?.beats[s.beat] ?? null,
    upcoming: head?.game ?? null,
    setSpeed: (speed: Speed) => {
      saveSpeed(speed);
      dispatch({ type: "speed", speed });
    },
    skip: () => dispatch({ type: "skip" }),
    resume: () => dispatch({ type: "resume" }),
  };
}
