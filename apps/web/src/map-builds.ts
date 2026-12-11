import { isComplete } from "./card";
import type { View } from "./types";

/** One built Landmark or Icon: who built it (seat from 1) and on which district. */
export interface Build {
  card: string;
  name: string;
  kind: "Landmark" | "Icon";
  district: string;
  player: string;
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

/** The winner's numbered gold builds and complete districts (gold outline and crown). */
export type Highlight = { builds: Build[]; districts: string[] };

/**
 * What the winner gets to show. The win mode is read only here, so a new win condition (#162) adds
 * a case. Today (SPEC §3.2) it is the winner's complete districts and the builds on them.
 */
export function highlight(view: View, builds: readonly Build[], winner: string | null): Highlight {
  const none = { builds: [], districts: [] };
  const player = view.players.find((p) => p.id === winner);
  if (!player) return none;
  const districts = [
    ...new Set(player.tableau.filter((s) => isComplete(s, view)).map((s) => s.district)),
  ];
  const mine = builds.filter((b) => b.player === player.id);
  // "total": a build counts wherever it sits (SPEC §3.2), so every one of the winner's builds shows.
  const counted =
    view.rules.win?.require === "total" ? mine : mine.filter((b) => districts.includes(b.district));
  return { districts, builds: counted };
}
