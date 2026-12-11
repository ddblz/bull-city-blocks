import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Face } from "./Cards";
import { Dialog } from "./Dialog";
import { useDrop } from "./drop-context";
import { BANK_ID, setId } from "./drop-targets";
import { type HeldSet, holdingsOf } from "./holdings";
import { MyProgress } from "./MyProgress";
import { type RowFit, rowFit } from "./row-fit";
import { BankPile, SetPile } from "./TableSets";
import { needsText, rentLine, rentNow } from "./table-summary";
import type { View } from "./types";

/** Your row on a laptop (#116): your name plate, your sets with rent now, and your bank at the far right. */
export function YourRow(props: {
  player: string;
  view: View;
  /** Buttons for a card you have on the table (move a wild, add an upgrade ...). */
  extra: (id: string) => ReactNode;
  changed?: string[];
  /** The room is waiting on you: the name plate says so (#237). */
  myTurn?: boolean;
  /** A move's own popup is open: this one steps aside. */
  chooserOpen?: boolean;
}) {
  const { view } = props;
  const [open, setOpen] = useState<string | null>(null);
  const drop = useDrop();
  useEffect(() => {
    if (props.chooserOpen) setOpen(null);
  }, [props.chooserOpen]);
  const me = view.players.find((p) => p.id === props.player);
  const { sets, bank } = holdingsOf(view, props.player);
  const keyOf = (s: HeldSet) => s.set.cards[0] ?? s.set.district;
  const openSet = sets.find((s) => keyOf(s) === open);
  const lit = (key: string) => props.changed?.includes(`${props.player}:${key}`) ?? false;
  const cards = openSet ? openSet.cards : bank;
  const list = useRef<HTMLUListElement>(null);
  const [fit, setFit] = useState<RowFit>({ overlap: 0 });
  const count = sets.length;
  // Sets that outgrow the row slide under each other before they wrap or the row scrolls (#247).
  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul) return;
    const measure = () => {
      const items = [...ul.querySelectorAll<HTMLElement>(".pile-item")];
      const widest = Math.max(0, ...items.map((li) => li.offsetWidth));
      const gap = Number.parseFloat(getComputedStyle(ul).columnGap) || 8;
      const next = rowFit(count, ul.clientWidth, widest || 120, gap);
      setFit((old) => (old.overlap === next.overlap ? old : next));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    // The row itself and every set: a caption or a font arriving later changes a set's width.
    const watch = new ResizeObserver(measure);
    watch.observe(ul);
    for (const li of ul.querySelectorAll(".pile-item")) watch.observe(li);
    return () => watch.disconnect();
  }, [count]);
  const compressed = fit.overlap > 0;
  return (
    <div className="your-row" {...drop("area:mine")}>
      <div className="your-row__id">
        <strong className={props.myTurn ? "plate is-turn" : "plate"}>You</strong>
        {props.myTurn && <span className="turn-pill">Your turn</span>}
        {me && <MyProgress player={me} view={view} />}
      </div>
      <ul
        ref={list}
        className={`piles${compressed ? " is-compressed" : ""}`}
        style={compressed ? ({ "--set-overlap": `${fit.overlap}px` } as CSSProperties) : undefined}
        aria-label="Your districts"
      >
        {sets.map((s) => (
          <SetPile
            key={keyOf(s)}
            held={s}
            view={view}
            changed={lit(keyOf(s))}
            onOpen={() => setOpen(keyOf(s))}
            dropId={setId(props.player, keyOf(s))}
            caption={`rent now $${rentNow(s.set, view)} · ${needsText(s.set, view)}`}
          />
        ))}
        {sets.length === 0 && (
          <li className="piles__empty">Play a property to start a district.</li>
        )}
      </ul>
      <BankPile
        bank={bank}
        view={view}
        label="Your bank"
        drop={drop(BANK_ID)}
        changed={lit("bank")}
        onOpen={() => setOpen("bank")}
      />
      {(openSet || open === "bank") && (
        <Dialog label={openSet ? openSet.name : "Your bank"} onClose={() => setOpen(null)}>
          {openSet && <p>{rentLine(openSet.set, view)}</p>}
          <ul className="cards faces">
            {cards.map((id) => (
              <li key={id}>
                <Face id={id} view={view} compact complete={openSet?.full ?? false} />
                <div className="card-actions">{props.extra(id)}</div>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </div>
  );
}
