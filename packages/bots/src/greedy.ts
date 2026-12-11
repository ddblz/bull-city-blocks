import type { CardInstanceId, Move, PlayerView, PropertySet } from "@bull-city-blocks/engine";
import type { Policy } from "./policy";

/** Gap between the priority tiers of {@link scoreMoves}; in-tier detail is squashed below it. */
const TIER = 10;
/** Maps a non-negative in-tier detail (a rent, a set size) to [0, TIER), keeping its order. */
const squash = (x: number) => ((TIER - 1) * x) / (x + TIER);

/**
 * Scores every legal move for the greedy priority list; higher is better. In Play: complete a
 * district (by playing a property, a Hostile Takeover, or a Buyout / Swap Meet that completes a
 * set), else draw with Walk-Off Win, else put a Landmark or Icon on the district with the highest
 * rent now, else play the rent or Food Truck Rodeo with the highest expected payout, else play a
 * property (joining its biggest set), else bank cash, else bank a Landmark or Icon, else end the
 * turn. It pays and discards its lowest-value cards (bank before tableau) and Appeals steals of
 * its best set. Each priority is a tier, `TIER` apart, so the best move wins by a clear margin.
 * Only when `win.require` is `"builds"` or `"total"` does it also steer toward builds: an upgrade on a complete
 * district first, then completing a district we hold an upgrade for, never banking an upgrade while
 * a district of ours has no build, and keeping upgrades when it pays or discards. Under `"total"`
 * (districts plus builds) any upgrade play is progress, so with `upgrades.onIncomplete` an upgrade
 * on an incomplete set counts and such a set can also take a banked upgrade. Under the `"districts"`
 * rules those rules are skipped, so the scores are exactly as before.
 * Scores are comparable only within one call.
 */
export function scoreMoves(view: PlayerView, legal: readonly Move[]): number[] {
  const require = view.rules.win.require;
  const totalWin = require === "total";
  const buildsWin = require === "builds" || totalWin;
  const onIncomplete = view.rules.upgrades.onIncomplete === true;
  const isUpgrade = (card: CardInstanceId) => {
    const kind = view.cards[card]?.kind;
    return kind === "landmark" || kind === "icon";
  };
  // Under builds-win an upgrade is worth keeping: it counts as one more than its face value.
  const value = (card: CardInstanceId) =>
    (view.cards[card]?.value ?? 0) + (buildsWin && isUpgrade(card) ? TIER : 0);
  const me = view.players.find((p) => p.id === view.viewer);
  const tableau = me?.tableau ?? [];

  switch (view.phase) {
    case "draw": // SPEC §3.2 step 1: always take the draw first
      return legal.map((m) => (m.type === "draw" ? 1 : Number.NEGATIVE_INFINITY));
    case "respond": {
      const chosen = respond(view, legal, tableau);
      return legal.map((m) => (m === chosen ? 1 : 0));
    }
    case "pay":
      return legal.map((m) =>
        m.type === "pay"
          ? -(
              m.cards.reduce((n, c) => n + value(c), 0) +
              (me?.bank.includes(m.cards[0] ?? "") ? 0 : 0.5)
            )
          : Number.NEGATIVE_INFINITY,
      );
    case "discard":
      return legal.map((m) => (m.type === "discard" ? -value(m.card) : Number.NEGATIVE_INFINITY));
  }

  const district = (m: Move) => {
    if (m.type !== "playProperty") return undefined;
    const def = view.cards[m.card];
    return m.district ?? (def?.kind === "property" ? def.district : undefined);
  };
  const openSet = (d: string) => {
    const size = view.districts[d]?.setSize ?? 0;
    return tableau
      .filter((s) => s.district === d && s.cards.length < size)
      .sort((a, b) => b.cards.length - a.cards.length)[0];
  };
  const completes = (m: Move) => {
    const d = district(m);
    const set = d === undefined ? undefined : openSet(d);
    return set !== undefined && set.cards.length + 1 >= (view.districts[d as string]?.setSize ?? 0);
  };

  const action = (m: Move) => {
    if (m.type !== "playAction") return undefined;
    const def = view.cards[m.card];
    return def?.kind === "action" ? def.action : undefined;
  };
  const mineComplete = new Set(
    tableau
      .filter((set) => set.cards.length >= (view.districts[set.district]?.setSize ?? Infinity))
      .map((set) => set.district),
  );
  /** A steal whose card would complete one of our sets. */
  const stealCompletes = (m: Move) => {
    if (m.type !== "playAction" || m.take === undefined) return false;
    const def = view.cards[m.take];
    const d = def?.kind === "property" ? def.district : undefined;
    const set = d === undefined ? undefined : openSet(d);
    return set !== undefined && set.cards.length + 1 >= (view.districts[d as string]?.setSize ?? 0);
  };
  /** A set of ours that can take a build (a complete one; under `"total"` any with `onIncomplete`) with none yet. */
  const openBuilds = tableau.filter(
    (set) =>
      (mineComplete.has(set.district) || (totalWin && onIncomplete)) &&
      !set.landmark &&
      !set.icon &&
      view.districts[set.district]?.upgradable !== false,
  );
  const holdsUpgrade = (me?.hand ?? []).some(isUpgrade);
  const others = view.players.length - 1;
  const rodeoTargets = Math.min(others, view.rules.actions.foodTruckRodeo.maxTargets ?? others);
  const bankTier = (m: Move, kinds: string[]) =>
    m.type === "bank" && kinds.includes(view.cards[m.card]?.kind ?? "");

  return legal.map((m) => {
    if (buildsWin) {
      if (m.type === "playUpgrade" && (totalWin || mineComplete.has(m.district))) return 14 * TIER;
      if (completes(m) && holdsUpgrade) return 13 * TIER;
      if (bankTier(m, ["landmark", "icon"]) && openBuilds.length > 0) return -1;
    }
    if (completes(m)) return 12 * TIER;
    if (m.type === "playAction" && m.district !== undefined && !mineComplete.has(m.district))
      return 11 * TIER;
    if (stealCompletes(m)) return 10 * TIER;
    if (action(m) === "walkOffWin") return 9 * TIER;
    // An upgrade raises the rent of a district we already hold, so play it before cashing that rent in.
    if (m.type === "playUpgrade") {
      const rent = Math.max(
        0,
        ...tableau.filter((s) => s.district === m.district).map((s) => setRent(view, s)),
      );
      if (rent > 0) return 8 * TIER + squash(rent);
    }
    const payout =
      m.type === "playRent"
        ? rentPayout(view, tableau, m)
        : action(m) === "foodTruckRodeo"
          ? 2 * rodeoTargets
          : -1;
    if (payout > 0) return 7 * TIER + squash(payout);
    if (district(m) !== undefined)
      return 6 * TIER + squash(openSet(district(m) as string)?.cards.length ?? 0);
    if (bankTier(m, ["cash"])) return 3 * TIER;
    if (bankTier(m, ["landmark", "icon"])) return 2 * TIER;
    if (m.type === "endTurn") return TIER;
    return 0;
  });
}

/** The index of the highest score; the first wins a tie, so the choice is deterministic. */
export function argmax(scores: readonly number[]): number {
  let pick = 0;
  for (let i = 1; i < scores.length; i++)
    if ((scores[i] as number) > (scores[pick] as number)) pick = i;
  return pick;
}

/** The greedy bot: the legal move with the best {@link scoreMoves} score. */
export const greedy: Policy = (view, legal) => legal[argmax(scoreMoves(view, legal))] as Move;

/** What one set charges now: its ladder step plus the bonus of any Landmark and Icon on it. */
function setRent(view: PlayerView, set: PropertySet): number {
  const ladder = view.districts[set.district]?.rent ?? [];
  const { landmarkBonus, iconBonus } = view.rules.upgrades;
  const step = ladder[Math.min(set.cards.length, ladder.length) - 1] ?? 0;
  return step + (set.landmark ? landmarkBonus : 0) + (set.icon ? iconBonus : 0);
}

/** Expected payout of a rent play: the rent (doubled by a Rent Hike) times the players charged. */
function rentPayout(
  view: PlayerView,
  tableau: readonly PropertySet[],
  m: Extract<Move, { type: "playRent" }>,
): number {
  let rent = 0;
  for (const set of tableau.filter((s) => s.district === m.district))
    rent = Math.max(rent, setRent(view, set));
  const others = view.players.length - 1;
  const targets = m.target ? 1 : Math.min(others, view.rules.rent.pair.maxTargets ?? others);
  return rent * (m.hike ? 2 : 1) * targets;
}

/** Appeal a steal of our biggest set (or, as the attacker, keep our action); otherwise accept. */
function respond(view: PlayerView, legal: readonly Move[], tableau: readonly PropertySet[]): Move {
  const appeal = legal.find((m) => m.type === "respond" && m.appeal !== undefined);
  const accept = legal.find((m) => m.type === "respond" && m.appeal === undefined) as Move;
  const step = view.pending[0];
  if (appeal === undefined || step?.type !== "response") return accept;
  if (step.attacker === view.viewer) return appeal;
  const biggest = [...tableau].sort((a, b) => b.cards.length - a.cards.length)[0];
  const { effect } = step;
  const hitsBest =
    effect.kind === "takeover" ||
    ((effect.kind === "buyout" || effect.kind === "swap") &&
      biggest?.cards.includes(effect.take) === true);
  return hitsBest ? appeal : accept;
}
