import { applyMove, type GameState } from "@bull-city-blocks/engine";

/** A new game after the starting player's first draw (SPEC §3.2 step 1), so tests begin in Play. */
export function started<R extends { ok: boolean }>(created: R): R {
  const c = created as unknown as { ok: true; value: GameState } | { ok: false };
  if (!c.ok) return created;
  const drawn = applyMove(c.value, { type: "draw", player: c.value.currentPlayer });
  if (!drawn.ok) throw new Error(drawn.error);
  return { ok: true, value: drawn.value.state } as unknown as R;
}
