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

const Cards = (props: Common & { cards: string[]; district?: string | undefined }) => (
  <ul className="cards faces block__cards">
    {props.cards.map((id) => (
      <CardTile key={id} id={id} view={props.view} district={props.district} pick={props.pick} />
    ))}
  </ul>
);

/** A set: its district colour and name, cards out of set size (FULL when complete), rent now. */
export function SetBlock(props: Common & { held: HeldSet }) {
  const { held, view } = props;
  const color = districtColor(held.set.district);
  return (
    <section
      className={`block${held.full ? " is-full" : ""} ${props.className ?? ""}`.trim()}
      style={{ borderLeftColor: color }}
      aria-label={`${held.name}, ${held.label}`}
    >
      <h4>
        <span className="dot" style={{ background: color }} aria-hidden="true" />
        <span>
          {held.name} {held.label} · {rentLine(held.set, view)}
        </span>
      </h4>
      <Cards {...props} cards={held.cards} district={held.set.district} />
    </section>
  );
}

/** The bank: its total and its cards. */
export function BankBlock(props: Common & { cards: string[]; total: number }) {
  return (
    <section className={`block block--bank ${props.className ?? ""}`.trim()} aria-label="Bank">
      <h4>
        Bank ${props.total} · {props.cards.length} card{props.cards.length === 1 ? "" : "s"}
      </h4>
      <Cards {...props} />
    </section>
  );
}

/** Everything a player has on the table, as blocks. */
export function Blocks(props: Common & { player: string }) {
  const { sets, bank, bankTotal } = holdingsOf(props.view, props.player);
  if (sets.length === 0 && bank.length === 0) return <p className="blocks__empty">Nothing yet.</p>;
  return (
    <div className="blocks">
      {sets.map((held) => (
        <SetBlock
          key={held.set.cards[0] ?? held.set.district}
          held={held}
          view={props.view}
          pick={props.pick}
        />
      ))}
      {bank.length > 0 && (
        <BankBlock cards={bank} total={bankTotal} view={props.view} pick={props.pick} />
      )}
    </div>
  );
}
