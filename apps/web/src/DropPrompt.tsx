import { useEffect, useState } from "react";
import { Blocks } from "./Blocks";
import { Face } from "./Cards";
import { districtName, instanceLabel } from "./card";
import { type Field, nextStep, type Picked, PROMPT } from "./choice-flows";
import { ownerOf } from "./holdings";
import type { Move, View } from "./types";
import type { Drag } from "./useCardDrag";
import "./drag.css";

/** The card riding the pointer. It never takes pointer events, so the target under it is found. */
export function DragGhost({ drag, view }: { drag: Drag; view: View }) {
  return (
    <div className="drag-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
      <Face id={drag.card} view={view} compact selected />
    </div>
  );
}

/**
 * What a drop still needs (#119), asked in place: the card to give in a Swap Meet, the district for
 * a wild. Your own sets (or theirs, for a take) stay on the table and light up; Esc cancels.
 */
export function DropPrompt(props: {
  card: string;
  candidates: Move[];
  view: View;
  nameOf: (player: string) => string;
  onPlay: (move: Move) => void;
  onCancel: () => void;
}) {
  const { view, onCancel } = props;
  const [picked, setPicked] = useState<Picked>({});
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCancel]);
  const step = nextStep(props.candidates, picked);
  if (step.kind !== "choose") return null;
  const choose = (field: Field, value: string | null) => {
    const next = { ...picked, [field]: value };
    const after = nextStep(props.candidates, next);
    if (after.kind === "done") props.onPlay(after.move);
    else setPicked(next);
  };
  const byCard = step.field === "take" || step.field === "give";
  const owners = byCard
    ? [
        ...new Set(
          step.field === "give"
            ? [view.viewer]
            : step.options.flatMap((o) => (o ? [ownerOf(view, o)?.player ?? ""] : [])),
        ),
      ]
    : [];
  const label = (value: string | null) =>
    step.field === "target"
      ? props.nameOf(value ?? "")
      : step.field === "district"
        ? districtName(value ?? "", view)
        : step.field === "hike"
          ? value === null
            ? "No"
            : "Yes, with Rent Hike"
          : instanceLabel(value ?? "", view);
  return (
    <section className="drop-prompt" aria-label="Finish this move">
      <p className="banner">
        {instanceLabel(props.card, view)}: {PROMPT[step.field]}
      </p>
      {owners.map((id) => (
        <Blocks
          key={id}
          view={view}
          player={id}
          pick={{
            can: (c) => step.options.includes(c),
            why: () => "Can't be chosen",
            onPick: (c) => choose(step.field, c),
          }}
        />
      ))}
      {!byCard &&
        step.options.map((value) => (
          <button key={value ?? "none"} type="button" onClick={() => choose(step.field, value)}>
            {label(value)}
          </button>
        ))}
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
    </section>
  );
}
