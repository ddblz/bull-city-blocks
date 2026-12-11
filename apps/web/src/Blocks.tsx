import { useState } from "react";
import "./blocks.css";
import { Face } from "./Cards";
import { districtName, instanceLabel } from "./card";
import { districtColor } from "./district-colors";
import { type HeldSet, holdingsOf } from "./holdings";
import { rentLine } from "./table-summary";
import type { View } from "./types";

/**
 * Blocks (#100): a player's sets and bank drawn as blocks of small card faces. Used by the opponent
 * trays and by the target steps of the choice popup (and, later, the payment panel).
 */

/** Makes cards choosable: ineligible ones are dimmed, disabled and say why. */
export interface CardPick {
  can: (card: string) => boolean;
  why: (card: string) => string;
  /** What picking it does, in words (#151): its tooltip and accessible name. */
  outcome?: (card: string) => string;
  /** Already chosen in an earlier step: green ring and a check. */
  chosen?: (card: string) => boolean;
  onPick: (card: string) => void;
}

interface Common {
  view: View;
  pick?: CardPick | undefined;
  className?: string | undefined;
}

/** One card in a block. A wild says "Wild" and the district it stands in, in words. */
function CardTile(props: {
  id: string;
  view: View;
  /** The district of the set it sits in; absent for the bank. */
  district?: string | undefined;
  pick?: CardPick | undefined;
}) {
  const { id, view, pick } = props;
  const kind = view.cards[id]?.kind;
  const tag =
    kind === "wild"
      ? props.district
        ? `Wild in ${districtName(props.district, view)}`
        : "Wild"
      : kind === "landmark"
        ? "Landmark"
        : kind === "icon"
          ? "Icon"
          : null;
  const face = (
    <>
      <Face id={id} view={view} compact />
      {tag && <span className="tile__tag">{tag}</span>}
    </>
  );
  if (!pick) return <li className="tile">{face}</li>;
  const can = pick.can(id);
  const why = can ? "" : pick.why(id);
  const said = can ? pick.outcome?.(id) : undefined;
  const label =
    said ?? `${instanceLabel(id, view)}${tag ? `, ${tag}` : ""}${why ? `, ${why}` : ""}`;
  const chosen = pick.chosen?.(id) ?? false;
  return (
    <li
      className={chosen ? "tile is-chosen" : can ? "tile is-pickable" : "tile is-dimmed"}
      data-outcome={said}
    >
      <button
        type="button"
        className="tile__button"
        aria-label={label}
        disabled={!can}
        onClick={() => pick.onPick(id)}
      >
        {face}
      </button>
      {chosen && (
        <span className="tile__check" aria-hidden="true">
          ✓
        </span>
      )}
      {why && <span className="tile__why">{why}</span>}
    </li>
  );
}

/** Can the stack pick directly? Exactly one of its cards is eligible. */
const onlyEligible = (cards: string[], pick?: CardPick) => {
  const ok = pick ? cards.filter((c) => pick.can(c)) : [];
  return ok.length === 1 ? (ok[0] as string) : null;
};

/**
 * A set or the bank as ONE overlapped stack (#254). Cards overlap like the table tableau; every card
 * stays a button in the tab order, and focus, hover or a tap on the header fans them out. When only
 * one card is eligible, tapping the header picks it.
 */
function Stack(
  props: Common & {
    cards: string[];
    district?: string | undefined;
    title: string;
    badge: string;
    /** Rent now, after the badge. */
    detail?: string | undefined;
    full?: boolean;
    color?: string | undefined;
    label: string;
  },
) {
  const [fanned, setFanned] = useState(false);
  const { pick, cards } = props;
  const direct = onlyEligible(cards, pick);
  const onHeader = () => (direct && pick ? pick.onPick(direct) : setFanned(!fanned));
  return (
    <section
      className={`block${props.full ? " is-full" : ""}${fanned ? " is-fanned" : ""} ${props.className ?? ""}`.trim()}
      style={props.color ? { borderLeftColor: props.color } : undefined}
      aria-label={props.label}
    >
      <h4>
        {props.color && (
          <span className="dot" style={{ background: props.color }} aria-hidden="true" />
        )}
        <button
          type="button"
          className="block__head"
          aria-expanded={direct ? undefined : fanned}
          aria-label={
            direct && pick
              ? (pick.outcome?.(direct) ??
                `${props.title}, pick ${instanceLabel(direct, props.view)}`)
              : `${props.title}, ${props.badge}. ${fanned ? "Fold" : "Fan out"} the cards`
          }
          onClick={onHeader}
        >
          <span>{props.title}</span> <span className="badge">{props.badge}</span>
        </button>
        {props.detail && <span className="block__detail">{` · ${props.detail}`}</span>}
        {props.full && pick && (
          <span className="block__note">complete: can't be taken or given</span>
        )}
      </h4>
      <ul className="cards faces block__cards">
        {cards.map((id) => (
          <CardTile key={id} id={id} view={props.view} district={props.district} pick={pick} />
        ))}
      </ul>
    </section>
  );
}

/** A set: its district colour and name, a count badge (FULL when complete), rent now. */
export function SetBlock(props: Common & { held: HeldSet }) {
  const { held, view } = props;
  return (
    <Stack
      {...props}
      cards={held.cards}
      district={held.set.district}
      color={districtColor(held.set.district)}
      title={held.name}
      detail={rentLine(held.set, view)}
      badge={held.label}
      full={held.full}
      label={`${held.name}, ${held.label}`}
    />
  );
}

/** The bank: one stack with its total on the badge. */
export function BankBlock(props: Common & { cards: string[]; total: number }) {
  const n = props.cards.length;
  return (
    <Stack
      {...props}
      className={`block--bank ${props.className ?? ""}`.trim()}
      title="Bank"
      detail={`${n} card${n === 1 ? "" : "s"}`}
      badge={`$${props.total}`}
      label="Bank"
    />
  );
}
