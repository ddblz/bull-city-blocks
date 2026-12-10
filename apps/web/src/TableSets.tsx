import type { ReactNode } from "react";
import { totalValue } from "./card";
import { districtColor, districtText } from "./district-colors";
import { useDrop } from "./drop-context";
import type { HeldSet } from "./holdings";
import type { View } from "./types";

/** A set laid on the felt (#116): a stack of small cards under a district header, a tap opens it. */
export function SetPile(props: {
  held: HeldSet;
  view: View;
  onOpen: () => void;
  changed?: boolean;
  /** A line under the stack, e.g. rent now and what it still needs. */
  caption?: ReactNode;
  /** The id of this set as a drop target (#119). */
  dropId?: string;
}) {
  const { held, view } = props;
  const drop = useDrop();
  const cls = `pile${held.full ? " is-full" : ""}${props.changed ? " is-changed" : ""}`;
  return (
    <li className="pile-item" {...(props.dropId ? drop(props.dropId) : {})}>
      <button
        type="button"
        className={cls}
        aria-label={`${held.name} ${held.label}. Show the cards`}
        onClick={props.onOpen}
      >
        <span
          className="pile__head"
          style={{
            background: districtColor(held.set.district),
            color: districtText(held.set.district),
          }}
        >
          <span>{held.name}</span>
          <span>{held.label}</span>
        </span>
        {held.cards.map((id) => {
          const card = view.cards[id];
          const wild = card?.kind === "wild";
          return (
            <span key={id} className="pile__card">
              <span>{wild ? "Wild" : (card?.name ?? "Card")}</span>
              {wild && <span className="pile__wild">WILD</span>}
              {card?.kind === "landmark" && <span className="pile__wild">★</span>}
              {card?.kind === "icon" && <span className="pile__wild">◆</span>}
            </span>
          );
        })}
      </button>
      {props.caption && <span className="pile__caption">{props.caption}</span>}
    </li>
  );
}

/** A bank laid on the felt: a pile with its total and card count; a tap opens it. */
export function BankPile(props: {
  bank: readonly string[];
  view: View;
  onOpen: () => void;
  changed?: boolean;
  label?: string;
  /** Drop-target attributes, on your own bank (#120). */
  drop?: Record<string, string | undefined>;
}) {
  const total = totalValue(props.bank, props.view);
  const n = props.bank.length;
  return (
    <button
      type="button"
      className={`bank-pile${props.changed ? " is-changed" : ""}`}
      aria-label={`${props.label ?? "Bank"} $${total}, ${n} card${n === 1 ? "" : "s"}. Show the cards`}
      onClick={props.onOpen}
      {...props.drop}
    >
      <strong>${total}</strong>
      <span>
        {n} card{n === 1 ? "" : "s"}
      </span>
    </button>
  );
}
