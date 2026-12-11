import { useContext, useLayoutEffect, useRef, useState } from "react";
import { Face } from "./Cards";
import { Dialog } from "./Dialog";
import { DropContext, useDrop } from "./drop-context";
import { LayDown } from "./LayDown";
import type { Beat } from "./playback";
import type { Move, View } from "./types";
import "./piles.css";

/** What a drop target looks like to the drag work (#119, #120): idle, a valid target, or hovered. */
export type DropState = "idle" | "valid" | "hover";

/** The play area's enlarged zone while a card is dragged (#193): at least 8rem high, 60% of the table wide. */
function PlayReach() {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const table = el?.closest(".table");
    if (el && table) el.style.width = `${Math.round(table.getBoundingClientRect().width * 0.6)}px`;
  }, []);
  return <span ref={ref} className="drop-reach" aria-hidden="true" />;
}

/**
 * The middle of the table (#117): the draw pile, the discard pile and the play area, where a card
 * being played is laid face up with its caption before it takes effect.
 */
export function Piles(props: {
  view: View;
  beat: Beat | null;
  beatView: View | null;
  /** Your draw move when your turn is waiting on it: the pile becomes the thing to tap (#222). */
  draw?: Move | undefined;
  onDraw?: (move: Move) => void;
}) {
  const { view, beat } = props;
  const [open, setOpen] = useState(false);
  const drop = useDrop();
  const info = useContext(DropContext);
  const top = view.discard.at(-1);
  return (
    <section className="piles" aria-label="Piles and play area">
      {props.draw ? (
        <button
          type="button"
          className="pile pile--draw pile--ready"
          data-drop-state={"idle" satisfies DropState}
          aria-label={`Tap to draw. ${view.deckCount} cards in the deck`}
          onClick={() => props.draw && props.onDraw?.(props.draw)}
        >
          <span className="pile__back" aria-hidden="true" />
          <span className="pile__count">
            <span className="pile__n">Tap to draw</span>
          </span>
        </button>
      ) : (
        <div className="pile pile--draw" data-drop-state={"idle" satisfies DropState}>
          <span className="pile__back" aria-hidden="true" />
          <span className="pile__count">
            <span className="pile__n">{view.deckCount}</span> in deck
          </span>
        </div>
      )}
      <button
        type="button"
        className="pile pile--discard"
        data-drop-state={"idle" satisfies DropState}
        disabled={view.discard.length === 0}
        aria-label={`Discard pile, ${view.discard.length} cards. Open`}
        onClick={() => setOpen(true)}
      >
        {top ? <Face id={top} view={view} compact /> : <span className="pile__empty" />}
        <span className="pile__count">
          <span className="pile__n">{view.discard.length}</span> discarded
        </span>
      </button>
      <div className="play-area" {...drop("area:play")}>
        {info.dragging && info.targets.has("area:play") && <PlayReach />}
        {beat && <LayDown beat={beat} view={props.beatView ?? view} />}
      </div>
      {open && (
        <Dialog label="Discard pile" onClose={() => setOpen(false)}>
          <h2>Discard pile ({view.discard.length})</h2>
          <ul className="pile-list">
            {[...view.discard].reverse().map((id) => (
              <li key={id}>
                <Face id={id} view={view} compact />
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setOpen(false)}>
            Close
          </button>
        </Dialog>
      )}
    </section>
  );
}
