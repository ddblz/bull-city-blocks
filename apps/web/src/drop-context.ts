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
}

const NONE: DropInfo = { targets: new Set(), suggested: [], hover: null };
export const DropContext = createContext<DropInfo>(NONE);

/** Attributes that make an element a drop target: `drop("player:p2")`, spread onto it. */
export function useDrop(): (id: string) => Record<string, string | undefined> {
  const info = useContext(DropContext);
  return (id) => {
    const state: DropState = !info.targets.has(id) ? "idle" : info.hover === id ? "hover" : "valid";
    return {
      "data-drop-id": id,
      "data-drop-state": state,
      "data-suggested": state !== "idle" && info.suggested.includes(id) ? "true" : undefined,
    };
  };
}
