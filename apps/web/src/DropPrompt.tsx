import { useEffect, useRef, useState } from "react";
import { Face } from "./Cards";
import { districtName, instanceLabel } from "./card";
import {
  confirmText,
  FIELDS,
  type Field,
  fieldOf,
  matching,
  nextStep,
  type Picked,
  PROMPT,
  targetsPlayer,
} from "./choice-flows";
import { outcomeWords, stepOf, stepWords, whyNot } from "./highlight";
import { ownerOf } from "./holdings";
import { StackedHoldings } from "./StackedHoldings";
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
  // A target picked for a move against a player waits here until Confirm (#245).
  const [confirming, setConfirming] = useState<{ move: Move; value: string | null } | null>(null);
  const box = useRef<HTMLElement>(null);
  // The prompt can open below the fold on a laptop: bring it, and its next step, into view (#155).
  const asked = Object.keys(picked).length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll again when a step is answered
  useEffect(() => {
    box.current?.scrollIntoView?.({ block: "nearest", behavior: "auto" });
  }, [asked]);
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
    // Tapping a card, or answering the last question, plays; picking a player to play against
    // only highlights them until Confirm, so nothing is sent by a stray tap.
    const decided = field === "take" || field === "give" || field === "hike";
    if (after.kind === "done" && (decided || !targetsPlayer(after.move))) props.onPlay(after.move);
    else if (after.kind === "done") setConfirming({ move: after.move, value });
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
  // A Swap Meet is two steps (#151): theirs to take, then yours to give, the first pick kept in view.
  const fields = FIELDS.filter((f) => props.candidates.some((m) => fieldOf(m, f) !== null));
  const count = stepOf(step.field, fields);
  // The card being taken, once it is settled: picked in step 1, or fixed by where the card was dropped.
  const takes = new Set(matching(props.candidates, picked).map((m) => fieldOf(m, "take")));
  const taken = takes.size === 1 ? ([...takes][0] ?? null) : null;
  return (
    <section ref={box} className="drop-prompt" aria-label="Finish this move">
      <p className="banner">
        <strong>{instanceLabel(props.card, view)}</strong>{" "}
        {count ? stepWords(step.field, count.n, count.of) : PROMPT[step.field]}
        {count && (
          <span className="drop-prompt__dots" aria-hidden="true">
            <i className="is-on" />
            <i className={count.n === 2 ? "is-on" : ""} />
          </span>
        )}
      </p>
      {taken && step.field === "give" && (
        <p className="drop-prompt__took">
          You take: <strong>{instanceLabel(taken, view)}</strong> (${view.cards[taken]?.value ?? 0})
        </p>
      )}
      {owners.map((id) => (
        <StackedHoldings
          key={id}
          view={view}
          player={id}
          pick={{
            can: (c) => step.options.includes(c),
            why: (c) => whyNot(step.field, c, view),
            outcome: (c) => outcomeWords(step.field, c, view),
            chosen: (c) => c === taken,
            onPick: (c) => choose(step.field, c),
          }}
        />
      ))}
      {!byCard &&
        step.options.map((value) => (
          <button
            key={value ?? "none"}
            type="button"
            className={confirming && confirming.value === value ? "is-chosen" : undefined}
            aria-pressed={confirming ? confirming.value === value : undefined}
            onClick={() => choose(step.field, value)}
          >
            {label(value)}
          </button>
        ))}
      {confirming && (
        <>
          <p className="confirm">{confirmText(confirming.move, view, props.nameOf)}</p>
          <button type="button" className="primary" onClick={() => props.onPlay(confirming.move)}>
            Confirm
          </button>
        </>
      )}
      <button
        type="button"
        className="sheet__x drop-prompt__x"
        aria-label="Close"
        onClick={onCancel}
      >
        <span aria-hidden="true">✕</span>
      </button>
    </section>
  );
}
