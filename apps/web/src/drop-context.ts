import { createContext, useContext } from "react";
import type { DropState } from "./Piles";

/** What the table knows about a drag in progress, for the places a card can land (#119). */
export interface DropInfo {
  /** Where the card being dragged (or selected) can go. */
  targets: ReadonlySet<string>;
  /** The target the suggestions would pick. */
  suggested: readonly string[];
  /** The target under the pointer. */
  hover: string | null;
  /** A card is being dragged (not just selected): legal targets show their enlarged zone (#193). */
  dragging: boolean;
  /** What each target does, in words (#120), by target id. */
  labels: Readonly<Record<string, string>>;
  /** What each target is called (#121), so a lit zone reads as "Player 2's Hayti set: PLAY · …". */
  names: Readonly<Record<string, string>>;
}

const NONE: DropInfo = {
  targets: new Set(),
  suggested: [],
  hover: null,
  dragging: false,
  labels: {},
  names: {},
};
export const DropContext = createContext<DropInfo>(NONE);

/** Attributes that make an element a drop target: `drop("player:p2")`, spread onto it. */
export function useDrop(): (id: string) => Record<string, string | undefined> {
  const info = useContext(DropContext);
  return (id) => {
    const state: DropState = !info.targets.has(id) ? "idle" : info.hover === id ? "hover" : "valid";
    return {
      "data-drop-id": id,
      "data-drop-state": state,
      "data-outcome": state !== "idle" ? info.labels[id] : undefined,
      ...(state !== "idle" && info.labels[id]
        ? { role: "group", "aria-label": `${info.names[id] ?? id}: ${info.labels[id]}` }
        : {}),
      "data-suggested": state !== "idle" && info.suggested.includes(id) ? "true" : undefined,
    };
  };
}
