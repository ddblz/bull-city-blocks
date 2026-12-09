import { useState } from "react";
import { Face } from "./Cards";
import { totalValue } from "./card";
import { districtColor } from "./district-colors";
import { type HeldSet, holdingsOf } from "./holdings";
import { MiniSet } from "./Stacks";
import { districtsDone, rentLine } from "./table-summary";
import type { View } from "./types";

type Seat = View["players"][number];
interface Shared {
  view: View;
  nameOf: (player: string) => string;
  /** The player the game is waiting on. */
  awaited: string | null;
  /** Sets and banks that changed in the last move (#99), as `player:first card` and `player:bank`. */
  changed?: string[];
}

/** Opponents (#58): trays of what's public. On a phone (#59) the Table view shows a strip of chips instead. */
export function Opponents(props: Shared) {
  const { view } = props;
  const [peek, setPeek] = useState<string | null>(null);
  const others = view.players.filter((p) => p.id !== view.viewer);
  const peeked = others.find((p) => p.id === peek);
  return (
    <>
      <ul className="strip" aria-label="Opponents">
        {others.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className={props.awaited === p.id ? "strip-chip is-awaited" : "strip-chip"}
              aria-expanded={peek === p.id}
              onClick={() => setPeek(peek === p.id ? null : p.id)}
            >
              <strong>{props.nameOf(p.id)}</strong>
              <span>
                {p.handCount} in hand · ${totalValue(p.bank, view)} · {districtsDone(p, view)}/
                {view.rules.districtsToWin} sets
              </span>
              <span className="mini-sets">
                {p.tableau.map((set) => (
                  <MiniSet key={set.cards[0] ?? set.district} set={set} view={view} />
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {peeked && (
        <ul className="peek">
          <Tray p={peeked} {...props} />
        </ul>
      )}
      <ul className="trays" aria-label="Opponents' trays">
        {others.map((p) => (
          <Tray key={p.id} p={p} {...props} />
        ))}
      </ul>
    </>
  );
}

function Tray({ p, view, nameOf, awaited: awaitedId, changed = [] }: Shared & { p: Seat }) {
  const lit = (key: string) => changed.includes(`${p.id}:${key}`);
  const awaited = awaitedId === p.id;
  // Each set and the bank open on their own tap (#89), so you see just what you ask for.
  const [open, setOpen] = useState<string[]>([]);
  const toggle = (key: string) =>
    setOpen((o) => (o.includes(key) ? o.filter((k) => k !== key) : [...o, key]));
  const { sets, bank, bankTotal } = holdingsOf(view, p.id);
  const keyOf = (s: HeldSet) => s.set.cards[0] ?? s.set.district;
  const faces = (cards: string[]) => (
    <ul className="cards faces">
      {cards.map((id) => (
        <li key={id}>
          <Face id={id} view={view} compact />
        </li>
      ))}
    </ul>
  );
  return (
    <li className={`${awaited ? "tray is-awaited" : "tray"}${lit("sets") ? " is-changed" : ""}`}>
      <div className="tray__head">
        <strong>{nameOf(p.id)}</strong>
        {awaited && <span className="tag">their move</span>}
        {p.delayed && <span className="tag">delayed</span>}
      </div>
      <p className="tray__stats">
        <span>{p.handCount} in hand</span>
        <span>${bankTotal} bank</span>
        <span>
          {districtsDone(p, view)}/{view.rules.districtsToWin} districts
        </span>
      </p>
      <ul className="chips">
        {sets.map((s) => (
          <li key={keyOf(s)}>
            <button
              type="button"
              className={`${s.full ? "chip chip-button is-full" : "chip chip-button"}${lit(keyOf(s)) ? " is-changed" : ""}`}
              aria-expanded={open.includes(keyOf(s))}
              onClick={() => toggle(keyOf(s))}
            >
              <span
                className="dot"
                style={{ background: districtColor(s.set.district) }}
                aria-hidden="true"
              />
              {s.name} {s.label}
            </button>
          </li>
        ))}
        {bank.length > 0 && (
          <li>
            <button
              type="button"
              className={lit("bank") ? "chip chip-button is-changed" : "chip chip-button"}
              aria-expanded={open.includes("bank")}
              onClick={() => toggle("bank")}
            >
              Bank ${bankTotal}
            </button>
          </li>
        )}
      </ul>
      {sets
        .filter((s) => open.includes(keyOf(s)))
        .map((s) => (
          <section key={keyOf(s)} className="tray__open" aria-label={`${s.name}, ${s.label}`}>
            <h4>
              {s.name} {s.label} · {rentLine(s.set, view)}
            </h4>
            {faces(s.cards)}
          </section>
        ))}
      {open.includes("bank") && bank.length > 0 && (
        <section className="tray__open" aria-label="Bank">
          <h4>Bank ${bankTotal}</h4>
          {faces(bank)}
        </section>
      )}
    </li>
  );
}
