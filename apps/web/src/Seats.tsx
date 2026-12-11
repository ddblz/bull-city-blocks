import { useState } from "react";
import { BankBlock, SetBlock } from "./Blocks";
import { Dialog } from "./Dialog";
import { districtColor, districtText } from "./district-colors";
import { useDrop } from "./drop-context";
import { setId } from "./drop-targets";
import { holdingsOf } from "./holdings";
import { seatLayout } from "./seat-layout";
import { BankPile, SetPile } from "./TableSets";
import { winProgress } from "./table-summary";
import type { View } from "./types";

interface Props {
  view: View;
  nameOf: (player: string) => string;
  /** The player the game is waiting on. */
  awaited: string | null;
  /** Sets and banks that changed in the last move (#99), as `player:first card` and `player:bank`. */
  changed?: string[];
  /** A phone (#123): every seat shows its sets as small stacks, never the full piles. */
  flat?: boolean;
}

/** Opponents on a laptop (#116): seats across the top of the table, each with its public cards. */
export function Seats({ view, nameOf, awaited, changed = [], flat = false }: Props) {
  const [tapped, setTapped] = useState<string[]>([]);
  const layout = seatLayout(
    view.players.map((p) => p.id),
    view.viewer,
    awaited,
    tapped,
  );
  const toggle = (id: string) =>
    setTapped((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  return (
    <ul className={`table-seats is-${layout.density}`} aria-label="Opponents">
      {layout.seats.map((seat) => {
        const p = view.players.find((x) => x.id === seat.id);
        return p ? (
          <Seat
            key={p.id}
            p={p}
            {...{ view, nameOf, changed }}
            awaited={awaited === p.id}
            compact={layout.density === "compact"}
            expanded={seat.expanded && !flat}
            onToggle={() => toggle(p.id)}
          />
        ) : null;
      })}
    </ul>
  );
}

function Seat(props: {
  p: View["players"][number];
  view: View;
  nameOf: (player: string) => string;
  awaited: boolean;
  changed: string[];
  compact: boolean;
  expanded: boolean;
  onToggle: () => void;
}) {
  const { p, view } = props;
  const [open, setOpen] = useState<string | null>(null);
  const drop = useDrop();
  const { sets, bank, bankTotal } = holdingsOf(view, p.id);
  const keyOf = (s: (typeof sets)[number]) => s.set.cards[0] ?? s.set.district;
  const openSet = sets.find((s) => keyOf(s) === open);
  const lit = (key: string) => props.changed.includes(`${p.id}:${key}`);
  const cls = ["table-seat", props.awaited && "is-awaited", props.compact && "is-compact"]
    .filter(Boolean)
    .join(" ");
  return (
    <li className={cls}>
      <div className="table-seat__plate" {...drop(`player:${p.id}`)}>
        {props.compact ? (
          <button
            type="button"
            className="table-seat__name"
            aria-expanded={props.expanded}
            onClick={props.onToggle}
          >
            {props.nameOf(p.id)}
          </button>
        ) : (
          <strong className={props.awaited ? "plate is-turn" : undefined}>
            {props.nameOf(p.id)}
          </strong>
        )}
        <span className="table-seat__backs" aria-hidden="true">
          {[...Array(Math.min(p.handCount, 5)).keys()].map((i) => (
            <span key={i} className="card-back" />
          ))}
        </span>
        <span>{p.handCount} cards</span>
        <span title="Progress toward winning">{winProgress(p, view).detail}</span>
        {props.awaited && <span className="turn-pill">their move</span>}
        {p.delayed && <span className="table-seat__tag">delayed</span>}
        <span className="table-seat__bank">
          <BankPile bank={bank} view={view} changed={lit("bank")} onOpen={() => setOpen("bank")} />
        </span>
      </div>
      {!props.expanded && (
        <ul className="minis" aria-label="Sets">
          {sets.map((s) => (
            <li
              key={keyOf(s)}
              className={s.full ? "mini is-full" : "mini"}
              {...drop(setId(p.id, keyOf(s)))}
              style={{
                background: districtColor(s.set.district),
                color: districtText(s.set.district),
              }}
              title={`${s.name} ${s.label}`}
            >
              <button
                type="button"
                aria-label={`${s.name} ${s.label}`}
                onClick={() => setOpen(keyOf(s))}
              >
                <span className="mini__name">{s.name.slice(0, 3)}</span>{" "}
                <span className="mini__label">{s.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <ul className="piles" hidden={!props.expanded}>
        {sets.map((s) => (
          <SetPile
            key={keyOf(s)}
            held={s}
            view={view}
            changed={lit(keyOf(s))}
            onOpen={() => setOpen(keyOf(s))}
            dropId={setId(p.id, keyOf(s))}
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
