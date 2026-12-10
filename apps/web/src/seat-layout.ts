/** How the opponents sit around the table (#124). Pure: the same players always give the same seats. */
export type SeatDensity = "centred" | "full" | "compact";

export interface SeatPlan {
  id: string;
  /** Shows its full blocks; a compact seat shows only a nameplate and mini stacks otherwise. */
  expanded: boolean;
}

export interface SeatLayout {
  density: SeatDensity;
  seats: SeatPlan[];
}

/** Opponents up to this many get full seats; more shrink to compact ones. */
export const FULL_SEATS = 4;

/**
 * `players` is in turn order. Seats run in turn order from the viewer's left to right, so the player
 * who moves after the viewer sits first and clockwise turn order matches the screen.
 * With one opponent the seat is centred; up to four get full seats; five to nine are compact, and
 * the active seat (and any the viewer tapped) expands.
 */
export function seatLayout(
  players: readonly string[],
  viewer: string,
  active: string | null,
  tapped: readonly string[] = [],
): SeatLayout {
  const at = Math.max(0, players.indexOf(viewer));
  const others = [...players.slice(at + 1), ...players.slice(0, at)];
  const density: SeatDensity =
    others.length <= 1 ? "centred" : others.length <= FULL_SEATS ? "full" : "compact";
  return {
    density,
    seats: others.map((id) => ({
      id,
      expanded: density !== "compact" || id === active || tapped.includes(id),
    })),
  };
}
