import { type ReactNode, useState } from "react";
import { Face } from "./Cards";
import { districtName, instanceLabel, totalValue } from "./card";
import { Dialog } from "./Dialog";
import { districtColor, districtText } from "./district-colors";
import { usePhone } from "./layout-mode";
import { MyProgress } from "./MyProgress";
import { BankStack, SetStack } from "./Stacks";
import { rentLine, setStatus } from "./table-summary";
import type { PropertySet, View } from "./types";

type Player = View["players"][number];

/** An open place for a Landmark or an Icon on a finished set. */
const slot = (label: string) => (
  <li key={label} className="slot">
    {label}
  </li>
);

/** A card in a stack (desktop): a tile showing its name and value; the stack overlaps its tiles. */
function StackTile(props: {
  id: string;
  view: View;
  extra: (id: string) => ReactNode;
  color?: string;
}) {
  const card = props.view.cards[props.id];
  return (
    <li
      className={`stack-tile kind-${card?.kind ?? "hidden"}`}
      style={props.color ? { borderLeftColor: props.color } : undefined}
      title={instanceLabel(props.id, props.view)}
    >
      <span className="stack-tile__name">
        {card?.kind === "cash" ? "Cash" : (card?.name ?? "Hidden card")}
      </span>
      <span className="stack-tile__value">${card?.value ?? 0}</span>
      <span className="card-actions">{props.extra(props.id)}</span>
    </li>
  );
}

function SetCard(props: {
  set: PropertySet;
  view: View;
  extra: (id: string) => ReactNode;
  /** Desktop: the set's cards are overlapped tiles, so a district stays one card wide. */
  stacked?: boolean;
}) {
  const { set, view } = props;
  const { full, size, have, label } = setStatus(set, view);
  const slots = full && view.districts[set.district]?.upgradable !== false;
  const card = (id: string) => (
    <li key={id}>
      <Face id={id} view={view} compact complete={full} />
      <div className="card-actions">{props.extra(id)}</div>
    </li>
  );
  const color = districtColor(set.district);
  const classes = ["set-card", full ? "is-full" : "", props.stacked ? "is-stacked" : ""]
    .filter(Boolean)
    .join(" ");
  const tiles = [
    ...set.cards,
    ...(set.landmark ? [set.landmark] : []),
    ...(set.icon ? [set.icon] : []),
  ];
  return (
    <li className={classes}>
      <header
        style={{ background: districtColor(set.district), color: districtText(set.district) }}
      >
        <span>{districtName(set.district, view)}</span>
        <span className="progress">{label}</span>
      </header>
      {props.stacked ? (
        <ul className="stack-tiles">
          {tiles.map((id) => (
            <StackTile key={id} id={id} view={view} extra={props.extra} color={color} />
          ))}
        </ul>
      ) : (
        <ul className="cards faces">
          {set.cards.map(card)}
          {slots && (set.landmark ? card(set.landmark) : slot("Landmark slot: open"))}
          {slots &&
            (set.icon
              ? card(set.icon)
              : slot(set.landmark ? "Icon slot: open" : "Icon slot: needs a Landmark"))}
        </ul>
      )}
      {!full && (
        <p className="status">
          {have >= size ? "Needs a property card" : `Needs ${size - have} more`}
        </p>
      )}
      <p className="rent">{rentLine(set, view)}</p>
    </li>
  );
}

/** Your districts (a grid of sets, with upgrade slots and rent) and your bank. `extra` adds a card's buttons. */
export function Districts(props: { player: Player; view: View; extra: (id: string) => ReactNode }) {
  const { player, view } = props;
  const phone = usePhone();
  // On a phone (#79) sets and the bank are stacks; a tap opens one in a sheet ("bank", or a set's first card).
  const [open, setOpen] = useState<string | null>(null);
  const openSet = player.tableau.find((s) => s.cards[0] === open);
  const set = (s: PropertySet, stacked = false) => (
    <SetCard
      key={s.cards[0] ?? s.district}
      set={s}
      view={view}
      extra={props.extra}
      stacked={stacked}
    />
  );
  const bankTiles = (
    <ul className="stack-tiles bank-tiles">
      {player.bank.map((id) => (
        <StackTile key={id} id={id} view={view} extra={props.extra} />
      ))}
    </ul>
  );
  const bank = (
    <ul className="cards faces">
      {player.bank.map((id) => (
        <li key={id}>
          <Face id={id} view={view} compact />
          <div className="card-actions">{props.extra(id)}</div>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="holdings">
      <section aria-labelledby="districts-h">
        <h3 id="districts-h">Your districts</h3>
        <p className="my-progress-line">
          <MyProgress player={player} view={view} label />
        </p>
        {player.tableau.length === 0 ? (
          <p className="status">Play a property to start a district.</p>
        ) : phone ? (
          <ul className="stacks">
            {player.tableau.map((s) => (
              <SetStack
                key={s.cards[0] ?? s.district}
                set={s}
                view={view}
                onOpen={() => setOpen(s.cards[0] ?? null)}
              />
            ))}
          </ul>
        ) : (
          <ul className="district-grid is-stacked">{player.tableau.map((s) => set(s, true))}</ul>
        )}
      </section>
      <section aria-labelledby="bank-h">
        <h3 id="bank-h">Your bank (${totalValue(player.bank, view)})</h3>
        {phone ? (
          <BankStack bank={player.bank} view={view} onOpen={() => setOpen("bank")} />
        ) : (
          bankTiles
        )}
      </section>
      {phone && (openSet || open === "bank") && (
        <Dialog
          label={openSet ? districtName(openSet.district, view) : "Your bank"}
          onClose={() => setOpen(null)}
        >
          {openSet ? <ul className="district-grid">{set(openSet)}</ul> : bank}
          <button type="button" onClick={() => setOpen(null)}>
            Close
          </button>
        </Dialog>
      )}
    </div>
  );
}
