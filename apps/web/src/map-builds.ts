import { isComplete } from "./card";
import type { View } from "./types";

/** One Landmark or Icon on a public tableau: who built it, and on which district's set. */
export interface Build {
  card: string;
  name: string;
  kind: "Landmark" | "Icon";
  district: string;
  player: string;
  /** The builder's seat number, from 1. */
  seat: number;
}

/**
 * Every built Landmark and Icon, in seat order and then tableau order (the order each player laid
 * their sets). Public tableaux only, so nothing hidden is shown.
 */
export function builtCards(view: View): Build[] {
  const out: Build[] = [];
  view.players.forEach((p, i) => {
    for (const set of p.tableau)
      for (const [kind, inst] of [
        ["Landmark", set.landmark],
        ["Icon", set.icon],
      ] as const) {
        const card = inst ? view.cards[inst] : undefined;
        if (card)
          out.push({
            card: card.id,
            name: card.name,
            kind,
            district: set.district,
            player: p.id,
            seat: i + 1,
          });
      }
  });
  return out;
}

export interface Highlight {
  /** The winner's builds that get the gold treatment, in the order they are numbered. */
  builds: Build[];
  /** The winner's complete districts (gold outline and crown). */
  districts: string[];
}

/**
 * What the winner gets to show. The win mode is read here and nowhere else, so a new win
 * condition (#162) only adds a case. Today ("complete districts win", SPEC §3.2) it is the winner's
 * complete districts and the builds standing on them. A stalled game has no winner.
 */
export function highlight(view: View, builds: readonly Build[], winner: string | null): Highlight {
  const none = { builds: [], districts: [] };
  const player = view.players.find((p) => p.id === winner);
  if (!player) return none;
  const districts = [
    ...new Set(player.tableau.filter((s) => isComplete(s, view)).map((s) => s.district)),
  ];
  return {
    districts,
    builds: builds.filter((b) => b.player === player.id && districts.includes(b.district)),
  };
}
