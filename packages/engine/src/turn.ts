import { actionMoves, DELAYED_DRAW, playAction } from "./actions";
import { checkPay, pay, payableCards } from "./payment";
import { playRent, rentMoves } from "./rent";
import { appealIn, resolvePending, respond } from "./respond";
import type { Result } from "./result";
import { winTotal } from "./ruleset";
import { moveWild, playUpgrade, tableauMoves } from "./tableau";
import type { CardInstanceId, GameEvent, GameState, Move, PlayerId, PlayerState } from "./types";
import { addToTableau, draw, isComplete, playerOf } from "./util";

/**
 * The turn loop (SPEC §3.2–3.3, §3.5 completion, §3.8; ARCHITECTURE §4.1). applyMove copies
 * everything it may change; card, district and rule data are shared because they never change.
 */

function draft(s: GameState): GameState {
  return {
    ...s,
    deck: [...s.deck],
    discard: [...s.discard],
    pending: [...s.pending],
    wildsMoved: [...s.wildsMoved],
    players: s.players.map((p) => ({
      ...p,
      hand: [...p.hand],
      bank: [...p.bank],
      tableau: p.tableau.map((set) => ({ ...set, cards: [...set.cards] })),
      prefs: { ...p.prefs },
    })),
  };
}

/** §3.2 step 1: the turn starts resting in the Draw phase; the only legal move is `draw`. Mutates `s`. */
export function startTurn(s: GameState, events: GameEvent[]): void {
  events.push({ type: "turnStarted", player: s.currentPlayer, turn: s.turn, round: s.round });
  s.phase = "draw";
  s.playsRemaining = 0;
  s.wildsMoved = [];
}

/** §3.2 step 1: draw 2, or 5 from an empty hand, then start the Play phase. Mutates `s`. */
function drawCards(s: GameState, events: GameEvent[]): void {
  const p = playerOf(s, s.currentPlayer);
  const n = p.hand.length === 0 ? s.rules.draw.emptyHand : s.rules.draw.perTurn;
  draw(s, p, p.delayed ? Math.min(n, DELAYED_DRAW) : n, events); // §4.5 Construction Delay
  p.delayed = false;
  s.phase = "play";
  s.playsRemaining = s.rules.playsPerTurn;
}

/** §3.5: districts where the player holds at least one complete set. */
export function completeDistricts(s: GameState, player: PlayerId): Set<string> {
  return new Set(
    playerOf(s, player)
      .tableau.filter((set) => isComplete(s, set))
      .map((set) => set.district),
  );
}

/**
 * Builds: each Landmark or Icon on one of the player's complete districts, or with `anywhere` on any
 * set (combo-win). Two sets of a district count one Landmark and one Icon.
 */
export function builds(s: GameState, player: PlayerId, anywhere = false): number {
  const done = completeDistricts(s, player);
  const counted = new Set<string>();
  let n = 0;
  for (const set of playerOf(s, player).tableau) {
    if (!anywhere && (!isComplete(s, set) || !done.has(set.district))) continue;
    for (const [kind, card] of [
      ["landmark", set.landmark],
      ["icon", set.icon],
    ] as const) {
      if (card === undefined) continue;
      const key = `${set.district}:${kind}`;
      if (counted.has(key)) continue;
      counted.add(key);
      n += 1;
    }
  }
  return n;
}

/** §3.2 `"total"` progress: complete districts plus builds. */
function progress(s: GameState, player: PlayerId): number {
  return completeDistricts(s, player).size + builds(s, player, true);
}

/** How far `player` is toward the ruleset's win condition (the number `hasWon` compares). */
export function winProgress(s: GameState, player: PlayerId): number {
  const { require } = s.rules.win;
  if (require === "builds") return builds(s, player);
  return require === "total" ? progress(s, player) : completeDistricts(s, player).size;
}

/** §3.2 step 4: has this player met the ruleset's win condition? */
function hasWon(s: GameState, player: PlayerId): boolean {
  const { require, buildsToWin } = s.rules.win;
  if (require === "builds") return builds(s, player) >= buildsToWin;
  if (require === "total") {
    return progress(s, player) >= winTotal(s.rules.win, s.players.length);
  }
  return completeDistricts(s, player).size >= s.rules.districtsToWin;
}

function endGame(s: GameState, result: PlayerId | "stall", events: GameEvent[]): void {
  s.phase = "gameOver";
  s.result = result;
  s.playsRemaining = 0;
  events.push({ type: "gameOver", result });
}

/** §3.8: passes the turn on, ending the game as a stall after `roundLimit` full rounds. */
function nextTurn(s: GameState, events: GameEvent[]): void {
  const i = s.players.findIndex((p) => p.id === s.currentPlayer);
  const next = s.players[(i + 1) % s.players.length] as PlayerState;
  if (next.id === s.startingPlayer) s.round += 1;
  if (s.round > s.rules.roundLimit) {
    endGame(s, "stall", events);
    return;
  }
  s.turn += 1;
  s.currentPlayer = next.id;
  startTurn(s, events);
}

/** §3.2 step 3: discard down to the hand limit, or pass the turn. */
function endPlay(s: GameState, events: GameEvent[]): void {
  if (playerOf(s, s.currentPlayer).hand.length > s.rules.hand.limit) s.phase = "discard";
  else nextTurn(s, events);
}

/** Who the game is waiting on: the head of the pending queue (a debtor or a responder), else the current player. */
export function awaitedPlayer(state: GameState): PlayerId | null {
  if (state.phase === "gameOver") return null;
  const step = state.pending[0];
  if (state.phase === "pay" && step?.type === "debt") return step.debtor;
  if (state.phase === "respond" && step?.type === "response") return step.awaiting;
  return state.currentPlayer;
}

/**
 * Every legal move for `player`. While paying, it lists one single-card `pay` per payable card;
 * a `pay` with several cards is legal too (checkPay) but not listed, to keep the list small.
 */
export function legalMoves(state: GameState, player: PlayerId): Move[] {
  if (player !== awaitedPlayer(state)) return [];
  const p = playerOf(state, player);
  if (state.phase === "draw") return [{ type: "draw", player }];
  if (state.phase === "respond") {
    const appeal = appealIn(state, p);
    return [
      { type: "respond", player },
      ...(appeal ? [{ type: "respond" as const, player, appeal }] : []),
    ];
  }
  if (state.phase === "pay")
    return payableCards(state, p).map((card) => ({ type: "pay", player, cards: [card] }));
  if (state.phase === "discard") return p.hand.map((card) => ({ type: "discard", player, card }));
  const moves: Move[] = [];
  if (state.playsRemaining > 0) {
    for (const card of p.hand) {
      const kind = state.cards[card]?.kind;
      if (kind === "property") moves.push({ type: "playProperty", player, card });
      if (
        kind === "cash" ||
        kind === "action" ||
        kind === "rent" ||
        kind === "landmark" ||
        kind === "icon"
      )
        moves.push({ type: "bank", player, card });
    }
    moves.push(...rentMoves(state, player), ...actionMoves(state, player));
  }
  moves.push(...tableauMoves(state, player));
  moves.push({ type: "endTurn", player });
  return moves;
}

const moveKey = (m: Move) =>
  JSON.stringify(Object.entries(m).sort(([a], [b]) => a.localeCompare(b)));

/** Applies a legal move. Illegal moves return an error and leave the input untouched. */
export function applyMove(
  state: GameState,
  move: Move,
): Result<{ state: GameState; events: GameEvent[] }> {
  const problem =
    move.type === "setPref"
      ? !state.players.some((x) => x.id === move.player)
        ? "unknown player"
        : move.autoPass === undefined && move.autoPay === undefined
          ? "nothing to set"
          : null
      : move.type === "pay"
        ? checkPay(state, move.player, move.cards)
        : legalMoves(state, move.player).some((m) => moveKey(m) === moveKey(move))
          ? null
          : "not a legal move";
  if (problem !== null)
    return { ok: false, error: `illegal move ${JSON.stringify(move)}: ${problem}` };
  const s = draft(state);
  const events: GameEvent[] = [];
  const p = playerOf(s, move.player);
  const take = (card: CardInstanceId) => p.hand.splice(p.hand.indexOf(card), 1);

  switch (move.type) {
    case "playProperty": {
      take(move.card);
      addToTableau(s, p, move.card, move.district);
      s.playsRemaining -= 1;
      events.push({ type: "propertyPlayed", player: p.id, card: move.card });
      break;
    }
    case "bank":
      take(move.card);
      p.bank.push(move.card);
      s.playsRemaining -= 1;
      events.push({ type: "banked", player: p.id, card: move.card });
      break;
    case "draw":
      drawCards(s, events);
      break;
    case "endTurn":
      endPlay(s, events);
      break;
    case "discard":
      take(move.card);
      s.discard.push(move.card);
      events.push({ type: "discarded", player: p.id, card: move.card });
      if (p.hand.length <= s.rules.hand.limit) nextTurn(s, events);
      break;
    case "playRent":
      playRent(s, move, events);
      break;
    case "playAction":
      playAction(s, move, events);
      break;
    case "pay":
      pay(s, move.cards, events);
      break;
    case "playUpgrade":
      playUpgrade(s, move, events);
      break;
    case "moveWild":
      moveWild(s, move, events);
      break;
    case "respond":
      respond(s, move.appeal, events);
      break;
    case "setPref":
      if (move.autoPass !== undefined) p.prefs.autoPass = move.autoPass;
      if (move.autoPay !== undefined) p.prefs.autoPay = move.autoPay;
      events.push({
        type: "prefSet",
        player: p.id,
        ...(move.autoPass !== undefined && { autoPass: move.autoPass }),
        ...(move.autoPay !== undefined && { autoPay: move.autoPay }),
      });
      break;
  }
  resolvePending(s, events);

  // §3.2 step 4: the win check runs after every move, for every player.
  if (s.phase !== "gameOver") {
    const winner = s.players.find((x) => hasWon(s, x.id));
    if (winner) endGame(s, winner.id, events);
    else if (s.phase === "play" && s.playsRemaining === 0) endPlay(s, events);
  }
  return { ok: true, value: { state: s, events } };
}

/** The winner, "stall" at the round limit, or null while the game is running. */
export function winner(state: GameState): PlayerId | "stall" | null {
  return state.result;
}
