import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Face } from "./Cards";
import { cardLabel, instanceLabel } from "./card";
import {
  appealChain,
  confirmText,
  FIELDS,
  type Field,
  fieldOf,
  matching,
  nextStep,
  type Picked,
  PROMPT,
  payment,
  targetsPlayer,
} from "./choice-flows";
import { choiceWords, outcomeWords, stepOf, stepWords, whyNot } from "./highlight";
import { ownerOf } from "./holdings";
import { StackedHoldings } from "./StackedHoldings";
import { suggest, suggestPayment } from "./suggest";
import { useSuggestions } from "./suggestions-setting";
import type { Move, View } from "./types";
import "./action-prompt.css";

type Play = (move: Move) => void;

/**
 * The one prompt for every place a player picks cards or targets (#255): a strip that names the step
 * (with dots and the X), the table's own stacked sets as stickers below it, and the controls in a
 * footer that never scrolls away. On a laptop it sits over the table; on a phone it is a bottom strip.
 */
function PromptShell(props: {
  label: string;
  title: ReactNode;
  /** Spoken when the step changes. */
  live: string;
  dots?: { n: number; of: number } | undefined;
  onClose?: (() => void) | undefined;
  onMinimize?: (() => void) | undefined;
  /** Stays under the strip while the body scrolls (the "YOU TAKE" card). */
  pinned?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  // Esc cancels (a payment or an answer can only be tucked away, never dismissed).
  const leave = props.onClose ?? props.onMinimize;
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    return () => {
      if (opener?.isConnected) opener.focus?.();
    };
  }, []);
  useEffect(() => {
    if (!leave) return;
    const esc = (e: globalThis.KeyboardEvent) => e.key === "Escape" && leave();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [leave]);
  // The step changed: bring the prompt, and its first pickable card, into view (#155).
  // biome-ignore lint/correctness/useExhaustiveDependencies: run again for each new step
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: "nearest", behavior: "auto" });
    ref.current?.querySelector(".action-prompt__body")?.scrollTo?.(0, 0);
  }, [props.live]);
  // Arrow keys walk the pickable cards (Tab does too); Enter picks, as a button does.
  const arrows = (e: KeyboardEvent) => {
    const key = e.key;
    if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(key)) return;
    const all = [
      ...(ref.current?.querySelectorAll<HTMLButtonElement>(".action-prompt__body button:enabled") ??
        []),
    ];
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      all[(at + (key === "ArrowRight" || key === "ArrowDown" ? 1 : -1) + all.length) % all.length];
    e.preventDefault();
    next?.focus();
  };
  return (
    <section ref={ref} className="action-prompt" aria-label={props.label}>
      <header className="action-prompt__strip">
        <strong className="action-prompt__title">{props.title}</strong>
        {props.dots && (
          <span className="drop-prompt__dots" aria-hidden="true">
            <i className="is-on" />
            <i className={props.dots.n === 2 ? "is-on" : ""} />
          </span>
        )}
        {leave && (
          <button
            type="button"
            className="sheet__x action-prompt__x"
            aria-label={props.onClose ? "Close" : "Minimize"}
            onClick={leave}
          >
            <span aria-hidden="true">{props.onClose ? "✕" : "–"}</span>
          </button>
        )}
      </header>
      {props.pinned}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: arrow keys move between the buttons inside */}
      <div className="action-prompt__body" onKeyDown={arrows}>
        {props.children}
      </div>
      {props.footer && <footer className="action-prompt__foot">{props.footer}</footer>}
      <p className="sr-only" role="status">
        {props.live}
      </p>
    </section>
  );
}

/** The "Show suggestions" setting (#101). */
function SuggestionsToggle(props: { on: boolean; set: (on: boolean) => void }) {
  return (
    <label className="setting">
      <input type="checkbox" checked={props.on} onChange={(e) => props.set(e.target.checked)} />{" "}
      Show suggestions
    </label>
  );
}

/**
 * Finishing a move that needs more picks: the card to take and give in a Swap Meet, a target, a
 * district. Eligible cards are stickers that say what they do; Esc and the X cancel.
 */
export function ActionPrompt(props: {
  card: string;
  candidates: Move[];
  view: View;
  nameOf: (player: string) => string;
  onPlay: Play;
  onCancel: () => void;
}) {
  const { view, onCancel } = props;
  const [picked, setPicked] = useState<Picked>({});
  const [showHints, setShowHints] = useSuggestions();
  // A move against a player waits here until Confirm (#245), so a stray tap sends nothing.
  const [confirming, setConfirming] = useState<{ move: Move; value: string | null } | null>(null);
  const step = nextStep(props.candidates, picked);
  const settled = step.kind === "done" ? step.move : null;
  const ready = confirming?.move ?? (settled && targetsPlayer(settled) ? settled : null);
  const choose = (field: Field, value: string | null) => {
    const next = { ...picked, [field]: value };
    const after = nextStep(props.candidates, next);
    const decided = field === "take" || field === "give" || field === "hike";
    if (after.kind === "done" && (decided || !targetsPlayer(after.move))) props.onPlay(after.move);
    else if (after.kind === "done") setConfirming({ move: after.move, value });
    else setPicked(next);
  };
  const choosing = step.kind === "choose" ? step : null;
  const name = instanceLabel(props.card, view);
  const fields = FIELDS.filter((f) => props.candidates.some((m) => fieldOf(m, f) !== null));
  const count = choosing ? stepOf(choosing.field, fields) : null;
  // The card being taken, once settled: picked in step 1, or fixed by where the card was dropped.
  const takes = new Set(matching(props.candidates, picked).map((m) => fieldOf(m, "take")));
  const taken = takes.size === 1 ? ([...takes][0] ?? null) : null;
  const byCard = choosing?.field === "take" || choosing?.field === "give";
  // Whose stickers to show: yours to give, theirs to take; otherwise the players this is about.
  const involved = [
    ...new Set(
      matching(props.candidates, picked).flatMap((m) =>
        (m.type === "playAction" || m.type === "playRent") && m.target ? [m.target] : [],
      ),
    ),
  ];
  const owners =
    choosing?.field === "give"
      ? [view.viewer]
      : choosing && byCard
        ? [...new Set(choosing.options.flatMap((o) => (o ? [ownerOf(view, o)?.player ?? ""] : [])))]
        : involved;
  const hint =
    choosing && showHints
      ? suggest(view, props.candidates, choosing.field, choosing.options)
      : null;
  const words = choosing
    ? count
      ? stepWords(choosing.field, count.n, count.of)
      : PROMPT[choosing.field]
    : ready
      ? "Check it, then confirm"
      : "";
  return (
    <PromptShell
      label="Finish this move"
      title={
        <>
          {name} <span className="action-prompt__words">{words}</span>
        </>
      }
      live={`${name}: ${words}`}
      dots={count ?? undefined}
      onClose={onCancel}
      pinned={
        taken && choosing?.field === "give" ? (
          <div className="you-take">
            <Face id={taken} view={view} compact />
            <p>
              <small>YOU TAKE</small>
              <strong>
                {instanceLabel(taken, view)} (${view.cards[taken]?.value ?? 0})
              </strong>
              <span>
                {ownerOf(view, taken)
                  ? `from ${props.nameOf(ownerOf(view, taken)?.player ?? "")}`
                  : ""}
              </span>
            </p>
          </div>
        ) : undefined
      }
      footer={
        ready && (
          <>
            <p className="confirm">{confirmText(ready, view, props.nameOf)}</p>
            <button type="button" className="primary" onClick={() => props.onPlay(ready)}>
              Confirm
            </button>
          </>
        )
      }
    >
      {owners.map((id) => (
        <section key={id} className="blocks-of" aria-label={`${props.nameOf(id)}'s blocks`}>
          <h3>{id === view.viewer ? "Yours" : props.nameOf(id)}</h3>
          <StackedHoldings
            view={view}
            player={id}
            pick={
              choosing && byCard
                ? {
                    can: (c) => choosing.options.includes(c),
                    why: (c) => whyNot(choosing.field, c, view),
                    outcome: (c) => outcomeWords(choosing.field, c, view),
                    chosen: (c) => c === taken,
                    onPick: (c) => choose(choosing.field, c),
                  }
                : undefined
            }
          />
        </section>
      ))}
      <SuggestionsToggle on={showHints} set={setShowHints} />
      {hint && byCard && (
        <p className="suggested">
          <strong>Suggested:</strong> {instanceLabel(hint.option as string, view)} — {hint.reason}
        </p>
      )}
      {choosing && !byCard && (
        <div className="action-prompt__options">
          {choosing.options.map((value) => (
            <button
              key={value ?? "none"}
              type="button"
              className={confirming?.value === value ? "is-chosen" : undefined}
              aria-pressed={confirming ? confirming.value === value : undefined}
              onClick={() => choose(choosing.field, value)}
            >
              {choiceWords(
                choosing.field,
                value,
                view,
                props.nameOf,
                matching(props.candidates, picked),
              )}
              {hint?.option === value && (
                <small className="suggested"> Suggested · {hint.reason}</small>
              )}
            </button>
          ))}
        </div>
      )}
    </PromptShell>
  );
}

/** §3.4: pick cards off your own table toward the debt; the strip keeps the running total. */
export function PaymentPrompt(props: {
  payable: string[];
  view: View;
  nameOf: (p: string) => string;
  onPlay: Play;
  onMinimize?: (() => void) | undefined;
  /** The picked cards, kept by the caller so they survive a minimize (#238). */
  selection?: [string[], (ids: string[]) => void] | undefined;
}) {
  const { view } = props;
  const own = useState<string[]>([]);
  const [selected, setSelected] = props.selection ?? own;
  const pay = payment(selected, props.payable, view);
  const step = view.pending[0];
  const [showHints, setShowHints] = useSuggestions();
  const hint = showHints ? suggestPayment(view, props.payable, pay.debt) : null;
  const left = pay.debt - pay.total;
  const tally = `$${pay.total} of $${pay.debt}${pay.short ? ` (short by $${left})` : pay.total > pay.debt ? ` (overpaying by $${-left}; no change is given)` : " (covers it exactly)"}`;
  const toggle = (c: string) =>
    setSelected(selected.includes(c) ? selected.filter((x) => x !== c) : [...selected, c]);
  return (
    <PromptShell
      label="Pay what you owe"
      title={
        <>
          You owe ${pay.debt}
          {step?.type === "debt" && ` to ${props.nameOf(step.creditor)}`}{" "}
          <span className="action-prompt__words">Selected {tally}</span>
        </>
      }
      live={`You owe $${pay.debt}. Selected ${tally}`}
      onMinimize={props.onMinimize}
      footer={
        <>
          {hint && (
            <button type="button" onClick={() => setSelected(hint.cards)}>
              Use suggestion: {hint.cards.map((c) => view.cards[c]?.name ?? "a card").join(", ")}
            </button>
          )}
          <button
            type="button"
            className="primary"
            disabled={pay.move === null}
            onClick={() => pay.move && props.onPlay(pay.move)}
          >
            Pay ${pay.total}
          </button>
        </>
      }
    >
      <StackedHoldings
        view={view}
        player={view.viewer}
        pick={{
          can: (c) => props.payable.includes(c),
          why: (c) => whyNot("take", c, view),
          outcome: (c) =>
            `${selected.includes(c) ? "Keep" : "Pay"} ${instanceLabel(c, view)} ($${view.cards[c]?.value ?? 0})${
              ownerOf(view, c)?.held?.full ? ", breaks a complete set" : ""
            }`,
          chosen: (c) => selected.includes(c),
          onPick: toggle,
        }}
      />
      <SuggestionsToggle on={showHints} set={setShowHints} />
    </PromptShell>
  );
}

/** §3.6: accept or Appeal, with the played card as a sticker and what each answer does. */
export function ResponsePrompt(props: {
  view: View;
  accept: Move;
  appeal?: Move | undefined;
  nameOf: (p: string) => string;
  onPlay: Play;
  onMinimize?: (() => void) | undefined;
}) {
  const { view, nameOf } = props;
  const chain = appealChain(view);
  if (!chain) return null;
  const card = view.cards[chain.card];
  const what = `${nameOf(chain.attacker)} played ${card ? cardLabel(card, view) : "an action"} on ${nameOf(chain.target)}`;
  return (
    <PromptShell
      label="Respond to an action"
      title={what}
      live={what}
      onMinimize={props.onMinimize}
      footer={
        <>
          <button type="button" className="primary" onClick={() => props.onPlay(props.accept)}>
            Accept: the action {chain.cancelsIfAccepted ? "is cancelled" : "goes ahead"}
          </button>
          {props.appeal && (
            <button type="button" onClick={() => props.appeal && props.onPlay(props.appeal)}>
              Appeal: play your own Appeal card
            </button>
          )}
        </>
      }
    >
      <Face id={chain.card} view={view} compact />
      <p>Appeals so far: {chain.appeals}.</p>
    </PromptShell>
  );
}
