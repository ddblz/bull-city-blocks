import { useState } from "react";
import { Blocks, type CardPick } from "./Blocks";
import { Face } from "./Cards";
import { cardLabel, districtName, instanceLabel } from "./card";
import {
  appealChain,
  confirmText,
  type Field,
  fieldOf,
  matching,
  nextStep,
  type Picked,
  PROMPT,
  payment,
  targetsPlayer,
} from "./choice-flows";
import { Dialog } from "./Dialog";
import { outcomeWords, whyNot } from "./highlight";
import { holdingsOf, ownerOf } from "./holdings";
import { suggest, suggestPayment } from "./suggest";
import { useSuggestions } from "./suggestions-setting";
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
  const [showHints, setShowHints] = useSuggestions();
  const step = nextStep(props.candidates, picked);
  const left = matching(props.candidates, picked);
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
    return instanceLabel(value, view);
  };
  /** The players this choice is about, so the popup can show what each of them has on the table. */
  const involved = [
    ...new Set(
      left.flatMap((m) =>
        (m.type === "playAction" || m.type === "playRent") && m.target ? [m.target] : [],
      ),
    ),
  ];
  const choose = (field: Field, value: string | null) => {
    const next = { ...picked, [field]: value };
    const after = nextStep(props.candidates, next);
    // Tapping a card (or answering the last question) plays; any other choice that lands on a move
    // against a player is confirmed first, so they see what it will do.
    const decided = field === "take" || field === "give" || field === "hike";
    if (after.kind === "done" && (decided || !targetsPlayer(after.move))) {
      props.onPlay(after.move);
      props.onClose();
    } else setPicked(next);
  };
  const choosing = step.kind === "choose" ? step : null;
  const byCard = choosing?.field === "take" || choosing?.field === "give";
  const hint = choosing && showHints ? suggest(view, left, choosing.field, choosing.options) : null;
  const pick: CardPick | undefined =
    choosing && byCard
      ? {
          can: (card) => choosing.options.includes(card),
          why: (card) => whyNot(choosing.field, card, view),
          outcome: (card) => outcomeWords(choosing.field, card, view),
          onPick: (card) => choose(choosing.field, card),
        }
      : undefined;
  /** Whose blocks to show: your own for "give which of yours", otherwise the players involved. */
  const shown = choosing?.field === "give" ? [view.viewer] : involved;
  return (
    <Dialog label="Choose" onClose={props.onClose}>
      <section className="chooser">
        <p className="banner">{instanceLabel(props.card, view)}</p>
        {step.kind !== "none" &&
          shown.map((id) => (
            <section key={id} className="blocks-of" aria-label={`${props.nameOf(id)}'s blocks`}>
              <h3>{id === view.viewer ? "Yours" : props.nameOf(id)}</h3>
              <Blocks view={view} player={id} pick={pick} />
            </section>
          ))}
        {choosing && (
          <>
            <p>{PROMPT[choosing.field]}</p>
            {hint && byCard && (
              <p className="suggested">
                <strong>Suggested:</strong> {instanceLabel(hint.option as string, view)} —{" "}
                {hint.reason}
              </p>
            )}
            {!byCard &&
              choosing.options.map((value) => (
                <button
                  key={value ?? "none"}
                  type="button"
                  onClick={() => choose(choosing.field, value)}
                >
                  {label(choosing.field, value)}
                  {hint?.option === value && (
                    <span className="suggested">
                      {" "}
                      <strong>Suggested</strong> · {hint.reason}
                    </span>
                  )}
                </button>
              ))}
          </>
        )}
        <SuggestionsToggle on={showHints} set={setShowHints} />
        {step.kind === "done" && (
          <>
            <p className="confirm">{confirmText(step.move, view, props.nameOf)}</p>
            <button
              type="button"
              className="primary"
              onClick={() => {
                props.onPlay(step.move);
                props.onClose();
              }}
            >
              Confirm
            </button>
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

/** The "Show suggestions" setting (#101), shared by the choice popup and the payment panel. */
function SuggestionsToggle(props: { on: boolean; set: (on: boolean) => void }) {
  return (
    <label className="setting">
      <input type="checkbox" checked={props.on} onChange={(e) => props.set(e.target.checked)} />{" "}
      Show suggestions
    </label>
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
  const [showHints, setShowHints] = useSuggestions();
  const hint = showHints ? suggestPayment(view, props.payable, pay.debt) : null;
  const toggle = (card: string) =>
    setSelected((s) => (s.includes(card) ? s.filter((c) => c !== card) : [...s, card]));
  return (
    <Dialog label="Pay what you owe">
      <section className="chooser">
        <p className="banner">
          You owe ${pay.debt}
          {step?.type === "debt" && ` to ${props.nameOf(step.creditor)}`}. Selected ${pay.total}
          {pay.short
            ? ` (short by $${pay.debt - pay.total})`
            : pay.total > pay.debt
              ? ` (covers it, overpaying by $${pay.total - pay.debt}; no change is given)`
              : " (covers it exactly)"}
        </p>
        {hint && (
          <p className="suggested">
            <strong>Suggested:</strong>{" "}
            {hint.cards.map((c) => view.cards[c]?.name ?? "a card").join(", ")} — {hint.reason}{" "}
            <button type="button" onClick={() => setSelected(hint.cards)}>
              Use suggestion
            </button>
          </p>
        )}
        <SuggestionsToggle on={showHints} set={setShowHints} />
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
