import { useState } from "react";
import { Face } from "./Cards";
import { cardLabel, districtName, instanceLabel } from "./card";
import {
  appealChain,
  type Field,
  fieldOf,
  matching,
  nextStep,
  type Picked,
  PROMPT,
  payment,
} from "./choice-flows";
import { Dialog } from "./Dialog";
import { holdingsOf, ownerOf } from "./holdings";
import type { Move, View } from "./types";

type Play = (move: Move) => void;

/** Builds a multi-step move for one card, offering only choices that lead to a legal move. */
export function Chooser(props: {
  card: string;
  candidates: Move[];
  view: View;
  nameOf: (player: string) => string;
  onPlay: Play;
  onClose: () => void;
}) {
  const { view } = props;
  const [picked, setPicked] = useState<Picked>({});
  const step = nextStep(props.candidates, picked);
  const left = matching(props.candidates, picked);
  /** The set or bank a card sits in, so a "Take which card?" choice says whose it is. */
  const where = (card: string) => {
    const o = ownerOf(view, card);
    if (!o) return "";
    const whose = o.player === view.viewer ? "your" : `${props.nameOf(o.player)}'s`;
    return o.bank ? ` — ${whose} bank` : ` — ${whose} ${o.held.name} (${o.held.label})`;
  };
  const label = (field: Field, value: string | null) => {
    if (field === "hike") return value === null ? "No" : "Yes, with Rent Hike";
    if (value === null) return "None";
    if (field === "target") {
      const h = holdingsOf(view, value);
      const sets = `${h.sets.length} set${h.sets.length === 1 ? "" : "s"}`;
      return `${props.nameOf(value)} · ${sets} · $${h.bankTotal} bank`;
    }
    if (field === "district") {
      const owner = left.find((m) => fieldOf(m, "district") === value);
      const who =
        owner?.type === "playAction" && owner.target ? ` — ${props.nameOf(owner.target)}'s` : "";
      return `${districtName(value, view)}${who}`;
    }
    return `${instanceLabel(value, view)}${where(value)}`;
  };
  /** The players this choice is about, so the popup can show what each of them has on the table. */
  const involved = [
    ...new Set(left.flatMap((m) => (m.type === "playAction" && m.target ? [m.target] : []))),
  ];
  const names = (cards: string[]) => cards.map((c) => view.cards[c]?.name ?? "?").join(", ");
  const choose = (field: Field, value: string | null) => {
    const next = { ...picked, [field]: value };
    const after = nextStep(props.candidates, next);
    if (after.kind === "done") {
      props.onPlay(after.move);
      props.onClose();
    } else setPicked(next);
  };
  return (
    <Dialog label="Choose" onClose={props.onClose}>
      <section className="chooser">
        <p className="banner">{instanceLabel(props.card, view)}</p>
        {step.kind === "choose" && involved.length > 0 && (
          <ul className="holdings-list" aria-label="What they have">
            {involved.map((id) => {
              const h = holdingsOf(view, id);
              return (
                <li key={id}>
                  <strong>{props.nameOf(id)}</strong>
                  {h.sets.length === 0 && h.bank.length === 0 && <span> has nothing yet</span>}
                  <ul>
                    {h.sets.map((s) => (
                      <li key={s.set.cards[0] ?? s.name} className={s.full ? "is-full" : undefined}>
                        {s.name} {s.label}: {names(s.cards)}
                      </li>
                    ))}
                    {h.bank.length > 0 && (
                      <li>
                        Bank ${h.bankTotal}: {names(h.bank)}
                      </li>
                    )}
                  </ul>
                </li>
              );
            })}
          </ul>
        )}
        {step.kind === "choose" && (
          <>
            <p>{PROMPT[step.field]}</p>
            {step.options.map((value) => (
              <button key={value ?? "none"} type="button" onClick={() => choose(step.field, value)}>
                {label(step.field, value)}
              </button>
            ))}
          </>
        )}
        {Object.keys(picked).length > 0 && (
          <button type="button" onClick={() => setPicked({})}>
            Start over
          </button>
        )}
        <button type="button" onClick={props.onClose}>
          Cancel
        </button>
      </section>
    </Dialog>
  );
}

/** §3.4: pick any mix of bank and tableau cards toward the debt, with a running total. */
export function PaymentPanel(props: {
  payable: string[];
  view: View;
  nameOf: (p: string) => string;
  onPlay: Play;
}) {
  const { view } = props;
  const [selected, setSelected] = useState<string[]>([]);
  const pay = payment(selected, props.payable, view);
  const step = view.pending[0];
  const toggle = (card: string) =>
    setSelected((s) => (s.includes(card) ? s.filter((c) => c !== card) : [...s, card]));
  return (
    <Dialog label="Pay what you owe">
      <section className="chooser">
        <p className="banner">
          You owe ${pay.debt}
          {step?.type === "debt" && ` to ${props.nameOf(step.creditor)}`}. Selected ${pay.total}
          {pay.short ? ` (short by $${pay.debt - pay.total})` : " (covers it; no change is given)"}
        </p>
        <ul className="pay-cards">
          {props.payable.map((card) => (
            <li key={card}>
              <label>
                <input
                  type="checkbox"
                  checked={selected.includes(card)}
                  onChange={() => toggle(card)}
                  aria-label={instanceLabel(card, view)}
                />
                <Face id={card} view={view} compact selected={selected.includes(card)} />
              </label>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="primary"
          disabled={pay.move === null}
          onClick={() => pay.move && props.onPlay(pay.move)}
        >
          Pay ${pay.total}
        </button>
      </section>
    </Dialog>
  );
}

/** §3.6: accept or Appeal, showing where the Appeal chain stands. */
export function ResponsePanel(props: {
  view: View;
  accept: Move;
  appeal?: Move | undefined;
  nameOf: (p: string) => string;
  onPlay: Play;
}) {
  const { view, nameOf } = props;
  const chain = appealChain(view);
  if (!chain) return null;
  const card = view.cards[chain.card];
  return (
    <Dialog label="Respond to an action">
      <section className="chooser">
        <Face id={chain.card} view={view} compact />
        <p className="banner">
          {nameOf(chain.attacker)} played {card ? cardLabel(card, view) : "an action"} on{" "}
          {nameOf(chain.target)}.
        </p>
        <p>
          Appeals so far: {chain.appeals}. If you accept, the action{" "}
          {chain.cancelsIfAccepted ? "is cancelled" : "goes ahead"}.
        </p>
        <button type="button" className="primary" onClick={() => props.onPlay(props.accept)}>
          Accept
        </button>
        {props.appeal && (
          <button type="button" onClick={() => props.appeal && props.onPlay(props.appeal)}>
            Appeal
          </button>
        )}
      </section>
    </Dialog>
  );
}
