import { useState } from "react";
import { BankBlock, SetBlock } from "./Blocks";
import { Dialog } from "./Dialog";
import { holdingsOf } from "./holdings";
import { BankPile, SetPile } from "./TableSets";
import { districtsDone } from "./table-summary";
import type { View } from "./types";

interface Props {
  view: View;
  nameOf: (player: string) => string;
  /** The player the game is waiting on. */
  awaited: string | null;
  /** Sets and banks that changed in the last move (#99), as `player:first card` and `player:bank`. */
  changed?: string[];
}

/** Opponents on a laptop (#116): seats across the top of the table, each with its public cards. */
export function Seats({ view, nameOf, awaited, changed = [] }: Props) {
  const others = view.players.filter((p) => p.id !== view.viewer);
  return (
    <ul className="table-seats" aria-label="Opponents">
      {others.map((p) => (
        <Seat key={p.id} p={p} {...{ view, nameOf, changed }} awaited={awaited === p.id} />
      ))}
    </ul>
  );
}

function Seat(props: {
  p: View["players"][number];
  view: View;
  nameOf: (player: string) => string;
  awaited: boolean;
  changed: string[];
}) {
  const { p, view } = props;
  const [open, setOpen] = useState<string | null>(null);
  const { sets, bank, bankTotal } = holdingsOf(view, p.id);
  const keyOf = (s: (typeof sets)[number]) => s.set.cards[0] ?? s.set.district;
  const openSet = sets.find((s) => keyOf(s) === open);
  const lit = (key: string) => props.changed.includes(`${p.id}:${key}`);
  return (
    <li className={props.awaited ? "table-seat is-awaited" : "table-seat"}>
      <div className="table-seat__plate">
        <strong>{props.nameOf(p.id)}</strong>
        <span className="table-seat__backs" aria-hidden="true">
          {[...Array(Math.min(p.handCount, 5)).keys()].map((i) => (
            <span key={i} className="card-back" />
          ))}
        </span>
        <span>{p.handCount} cards</span>
        <span>
          {districtsDone(p, view)}/{view.rules.districtsToWin} sets
        </span>
        {props.awaited && <span className="table-seat__tag">their move</span>}
        {p.delayed && <span className="table-seat__tag">delayed</span>}
        <span className="table-seat__bank">
          <BankPile bank={bank} view={view} changed={lit("bank")} onOpen={() => setOpen("bank")} />
        </span>
      </div>
      <ul className="piles">
        {sets.map((s) => (
          <SetPile
            key={keyOf(s)}
            held={s}
            view={view}
            changed={lit(keyOf(s))}
            onOpen={() => setOpen(keyOf(s))}
          />
        ))}
      </ul>
      {(openSet || open === "bank") && (
        <Dialog
          label={openSet ? openSet.name : `${props.nameOf(p.id)}'s bank`}
          onClose={() => setOpen(null)}
        >
          {openSet ? (
            <SetBlock held={openSet} view={view} />
          ) : (
            <BankBlock cards={bank} total={bankTotal} view={view} />
          )}
          <button type="button" onClick={() => setOpen(null)}>
            Close
          </button>
        </Dialog>
      )}
    </li>
  );
}
