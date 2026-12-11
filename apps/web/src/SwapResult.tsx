import { useEffect } from "react";
import { instanceLabel } from "./card";
import type { HistoryEntry, View } from "./types";

type Swap = { seq: number; attacker: string; target: string; give: string; take: string };

/** The newest standing Swap Meet in the log after `after` (#245), or null. */
export function latestSwap(log: HistoryEntry[], after: number): Swap | null {
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i];
    if (!e || e.seq <= after) break;
    const ev = e.event;
    if (ev.type === "actionResolved" && !ev.cancelled && ev.effect.kind === "swap")
      return {
        seq: e.seq,
        attacker: ev.attacker,
        target: ev.target,
        give: ev.effect.give,
        take: ev.effect.take,
      };
  }
  return null;
}

/** After a Swap Meet resolves: what each side gave and got. Esc or the button dismisses it. */
export function SwapResult(props: {
  swap: Swap;
  view: View;
  nameOf: (player: string) => string;
  onDismiss: () => void;
}) {
  const { swap, view, nameOf, onDismiss } = props;
  const mine = swap.attacker === view.viewer;
  const who = (p: string) => (p === view.viewer ? "You" : nameOf(p));
  const card = (id: string) => instanceLabel(id, view);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onDismiss();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onDismiss]);
  return (
    <section className="swap-result" role="status" aria-label="Swap Meet result">
      <p className="swap-result__title">Swap Meet · done</p>
      <ul className="swap-result__sides">
        <li>
          {who(swap.attacker)} gave <strong>{card(swap.give)}</strong> and got{" "}
          <strong>{card(swap.take)}</strong>
        </li>
        <li>
          {who(swap.target)} gave <strong>{card(swap.take)}</strong> and got{" "}
          <strong>{card(swap.give)}</strong>
        </li>
      </ul>
      <button type="button" onClick={onDismiss}>
        {mine ? "Got it" : "Dismiss"} <kbd>Esc</kbd>
      </button>
    </section>
  );
}
