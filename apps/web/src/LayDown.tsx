import { useEffect, useRef, useState } from "react";
import { Face } from "./Cards";
import { type Beat, SPEEDS, type Speed } from "./playback";
import type { View } from "./types";
import "./playback.css";

/** The card another player just laid down, face up with a caption, before the board shows its effect. */
export function LayDown({ beat, view }: { beat: Beat; view: View }) {
  return (
    <aside className={`laydown laydown--${beat.kind}`} aria-live="polite">
      {beat.card ? (
        <Face id={beat.card} view={view} compact />
      ) : (
        <span className="laydown__backs" aria-hidden="true">
          <i />
          <i />
        </span>
      )}
      <p key={beat.caption}>{beat.caption}</p>
    </aside>
  );
}

/** Speed controls: the speed-up button while others' turns play, and the saved speed. */
export function PlaybackBar(props: {
  busy: boolean;
  holding: boolean;
  speed: Speed;
  onSpeed: (s: Speed) => void;
  onSkip: () => void;
  onContinue: () => void;
}) {
  return (
    <div className="playback-bar">
      {props.holding ? (
        <button type="button" className="primary" onClick={props.onContinue}>
          Continue
        </button>
      ) : (
        <button type="button" disabled={!props.busy} onClick={props.onSkip}>
          Speed up
        </button>
      )}
      <label>
        Speed{" "}
        <select value={props.speed} onChange={(e) => props.onSpeed(e.target.value as Speed)}>
          {SPEEDS.map((s) => (
            <option key={s} value={s} style={{ textTransform: "capitalize" }}>
              {s === "step" ? "Step through" : s}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/** The speed icon in the top bar, with the speed controls in a small popover (#115). */
export function SpeedPopover(props: Parameters<typeof PlaybackBar>[0]) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <span className="speed-pop" ref={root}>
      <button
        ref={button}
        type="button"
        className="icon-btn"
        aria-label="Playback speed"
        aria-expanded={open}
        aria-controls="speed-popover"
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">⏩</span>
      </button>
      {open && (
        <fieldset id="speed-popover" className="speed-pop__panel" aria-label="Speed controls">
          <PlaybackBar {...props} />
        </fieldset>
      )}
    </span>
  );
}
