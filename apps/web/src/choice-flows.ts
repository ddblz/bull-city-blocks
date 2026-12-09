import type { Move, View } from "./types";

/** The fields a multi-step move is built from, in the order the player is asked for them. */
export const FIELDS = ["target", "district", "take", "give", "hike"] as const;
export type Field = (typeof FIELDS)[number];
/** What the player has chosen so far; `null` means "leave this field out" (e.g. no Rent Hike). */
export type Picked = Partial<Record<Field, string | null>>;

export type Step =
  | { kind: "choose"; field: Field; options: (string | null)[] }
  | { kind: "done"; move: Move }
  | { kind: "none" };

export const fieldOf = (move: Move, field: Field): string | null =>
  ((move as Partial<Record<Field, string>>)[field] ?? null) as string | null;

/** The candidate moves that agree with everything picked so far. */
export const matching = (candidates: readonly Move[], picked: Picked): Move[] =>
  candidates.filter((m) => Object.entries(picked).every(([f, v]) => fieldOf(m, f as Field) === v));

/**
 * The next step in building one of `candidates` (the legal moves for one card). Each step offers
 * only values that some remaining legal move has, so every finished move is in `legalMoves`.
 */
export function nextStep(candidates: readonly Move[], picked: Picked): Step {
  const left = matching(candidates, picked);
  const [first] = left;
  if (first === undefined) return { kind: "none" };
  for (const field of FIELDS) {
    if (field in picked) continue;
    const options = [...new Set(left.map((m) => fieldOf(m, field)))];
    if (options.length > 1) return { kind: "choose", field, options };
  }
  return { kind: "done", move: first };
}

/** The question asked for each field. */
export const PROMPT: Record<Field, string> = {
  target: "Which player?",
  district: "Which district?",
  take: "Take which card?",
  give: "Give which of yours?",
  hike: "Add a Rent Hike? (uses another play)",
};

/** SPEC §3.4: the cards picked toward a debt, their total, and the payment move to send. */
export function payment(selected: readonly string[], payable: readonly string[], view: View) {
  const cards = selected.filter((c) => payable.includes(c));
  const total = cards.reduce((n, c) => n + (view.cards[c]?.value ?? 0), 0);
  const step = view.pending[0];
  const debt = step?.type === "debt" ? step.amount : 0;
  const move: Move | null =
    cards.length > 0 && step?.type === "debt" ? { type: "pay", player: step.debtor, cards } : null;
  return { cards, total, debt, short: total < debt, move };
}

/** §3.6: where an Appeal chain stands, for the player being asked to respond. */
export function appealChain(view: View) {
  const step = view.pending[0];
  if (step?.type !== "response") return null;
  // Appeals alternate: an even count means the action stands if accepted, odd means it's cancelled.
  return { ...step, cancelsIfAccepted: step.appeals % 2 === 1 };
}

/** A move that affects another player: it gets a confirm step rather than playing at once (#100). */
export const targetsPlayer = (move: Move): boolean =>
  (move.type === "playAction" || move.type === "playRent") && move.target !== undefined;

/** "Play Buyout on Player 2, taking Erwin Rd?" */
export function confirmText(move: Move, view: View, nameOf: (player: string) => string): string {
  if (move.type !== "playAction" && move.type !== "playRent") return "Play this?";
  const name = (id: string) => view.cards[id]?.name ?? "a card";
  const district = (id: string) => view.districts[id]?.name ?? id;
  let text = `Play ${name(move.card)}`;
  if (move.target) text += ` on ${nameOf(move.target)}`;
  if (move.district) text += ` for ${district(move.district)}`;
  if (move.type === "playAction") {
    if (move.take) text += `, taking ${name(move.take)}`;
    if (move.give) text += ` and giving ${name(move.give)}`;
  }
  return `${text}?`;
}
