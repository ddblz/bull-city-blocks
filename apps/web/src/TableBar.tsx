import { type ReactNode, useEffect, useState } from "react";
import { playPips } from "./table-summary";
import type { StateMessage } from "./types";

/** Counts down from the seconds the server sent with this state, as a ring with the seconds in it. */
function Clock({ game }: { game: StateMessage }) {
  const total = game.clockSeconds;
  const [left, setLeft] = useState(total);
  useEffect(() => {
    if (total === null || !game) {
      setLeft(null);
      return;
    }
    const end = Date.now() + total * 1000;
    const tick = () => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [total, game]);
  if (left === null || total === null) return null;
  return (
    <span className="clock" role="timer" aria-label={`${left} seconds left`}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle className="ring-track" cx="18" cy="18" r="15.9" />
        <circle
          className="ring"
          cx="18"
          cy="18"
          r="15.9"
          pathLength="100"
          strokeDasharray={`${(100 * left) / total} 100`}
          transform="rotate(-90 18 18)"
        />
      </svg>
      <span>{left}s</span>
    </span>
  );
}

/** The bar across the top: the menu, turn, plays left, the clock, the status and icon buttons (#115). */
export function TableBar(props: {
  game: StateMessage;
  status: string;
  updates: number;
  /** The room is waiting on you: a "Your turn" pill (#237). */
  myTurn?: boolean;
  onUpdates?: (() => void) | undefined;
  onMenu: () => void;
  onLog: () => void;
  onMap: () => void;
  /** A must-answer box minimized to a chip (#238): "Pay $4", "Respond". */
  answer?: { label: string; onOpen: () => void } | null | undefined;
  /** The speed icon and its popover; the speed-up button and the speed choice. */
  speed: ReactNode;
}) {
  const { view } = props.game;
  const pips = playPips(view);
  return (
    <header className="table-bar">
      <button type="button" className="icon-btn" aria-label="Menu" onClick={props.onMenu}>
        <span aria-hidden="true">☰</span>
      </button>
      <span className="chip">
        Turn {view.turn}
        <span className="wide"> · Round {view.round}</span>
      </span>
      {props.myTurn && <span className="turn-pill">Your turn</span>}
      {props.answer && (
        <button type="button" className="text-btn answer-chip" onClick={props.answer.onOpen}>
          {props.answer.label}
        </button>
      )}
      {pips && (
        <span className="chip pips">
          {[...Array(pips.total).keys()].map((n) => (
            <span key={n} className={n < pips.used ? "pip used" : "pip"} aria-hidden="true" />
          ))}{" "}
          <span className="wide">
            {pips.left} of {pips.total} plays left
          </span>
          <span className="short">{pips.left} left</span>
        </span>
      )}
      <Clock game={props.game} />
      <p className="status-line">{props.status}</p>
      {props.onUpdates && (
        <button type="button" className="text-btn" onClick={props.onUpdates}>
          Updates{props.updates > 0 && <span className="badge">{props.updates}</span>}
        </button>
      )}
      <button type="button" className="icon-btn" aria-label="Log" onClick={props.onLog}>
        <span aria-hidden="true">≡</span>
      </button>
      {props.speed}
      <button
        type="button"
        className="icon-btn map-btn"
        aria-label="Neighborhoods"
        onClick={props.onMap}
      >
        <span aria-hidden="true">⌖</span>
      </button>
    </header>
  );
}
