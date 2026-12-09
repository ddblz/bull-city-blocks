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
