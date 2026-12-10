import { Dialog } from "./Dialog";
import { type Context, describeEvent } from "./describe-event";
import type { HistoryEntry } from "./types";

/** What the menu shows and changes: the room, the rules in play, and the player's two settings (#115). */
export interface MenuProps {
  room: string;
  link: string;
  /** Every difference from base, as lines (#39). */
  changes: string[];
  ruleset: string;
  autoPass: boolean;
  autoPay: boolean;
  onPref: (pref: { autoPass: boolean } | { autoPay: boolean }) => void;
  onClose: () => void;
}

/** The menu drawer: room code and link, the rules summary, Auto-pass, Autopay and How to play. */
export function MenuDrawer(props: MenuProps) {
  return (
    <Dialog label="Menu" drawer onClose={props.onClose}>
      <header className="drawer__head">
        <h2>Room {props.room}</h2>
        <button type="button" onClick={props.onClose}>
          Close
        </button>
      </header>
      <p className="share">
        <code>{props.link}</code>
        <button type="button" onClick={() => navigator.clipboard?.writeText(props.link)}>
          Copy
        </button>
      </p>
      <section aria-labelledby="menu-rules">
        <h3 id="menu-rules">
          Rules: {props.ruleset}
          {props.changes.length > 0 &&
            ` · ${props.changes.length} difference${props.changes.length === 1 ? "" : "s"} from base`}
        </h3>
        {props.changes.length > 0 && (
          <ul>
            {props.changes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </section>
      <section className="controls" aria-label="Settings">
        <label>
          <input
            type="checkbox"
            checked={props.autoPass}
            onChange={(e) => props.onPref({ autoPass: e.target.checked })}
          />{" "}
          Auto-pass
          <span className="hint"> Accept actions automatically when you can't Appeal.</span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={props.autoPay}
            onChange={(e) => props.onPref({ autoPay: e.target.checked })}
          />{" "}
          Autopay
          <span className="hint"> Pay debts for me: least overpaid, cash before property.</span>
        </label>
      </section>
      <p>
        <a className="help-link" href="#/how-to-play" target="_blank" rel="noreferrer">
          How to play
        </a>
      </p>
    </Dialog>
  );
}

/** The log drawer: the latest events, newest first, and the way back to the "since your last move" recap. */
export function LogDrawer(props: {
  entries: HistoryEntry[];
  ctx: Context;
  onRecap?: (() => void) | undefined;
  onClose: () => void;
}) {
  return (
    <Dialog label="Log" drawer onClose={props.onClose}>
      <header className="drawer__head">
        <h2>Log</h2>
        <button type="button" onClick={props.onClose}>
          Close
        </button>
      </header>
      {props.onRecap && (
        <button
          type="button"
          onClick={() => {
            props.onClose();
            props.onRecap?.();
          }}
        >
          Show what happened since your last move
        </button>
      )}
      <LogList entries={props.entries} ctx={props.ctx} />
    </Dialog>
  );
}

/** The events, newest first, in the recap's words. */
export function LogList(props: { entries: HistoryEntry[]; ctx: Context }) {
  return (
    <section className="log">
      <ol reversed>
        {[...props.entries].reverse().map((e) => (
          <li key={e.seq}>
            T{e.turn} · {describeEvent(e.event, props.ctx)}
          </li>
        ))}
      </ol>
    </section>
  );
}
