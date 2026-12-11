import type { Card, District } from "./content";
import type { RngState } from "./rng";
import type { RuleSet } from "./ruleset";

export type PlayerId = string;
/** Unique per physical card in a game: `<card id>:<deck copy>:<n>`, e.g. `cash-1:2:7`. */
export type CardInstanceId = string;

export interface PlayerPrefs {
  /** SPEC §3.6: starts at the ruleset's `autoPassDefault` (on in base). */
  autoPass: boolean;
  /** SPEC §3.4: pay debts for me, with the cheapest cards. Starts off. */
  autoPay: boolean;
}

/** One set of a district in a player's tableau (SPEC §3.5). */
export interface PropertySet {
  district: District["id"];
  cards: CardInstanceId[];
  /** §4.3 upgrades, only on a complete set (any set with `upgrades.onIncomplete`); an Icon needs a Landmark. */
  landmark?: CardInstanceId;
  icon?: CardInstanceId;
}

export interface PlayerState {
  id: PlayerId;
  hand: CardInstanceId[];
  bank: CardInstanceId[];
  tableau: PropertySet[];
  prefs: PlayerPrefs;
  /** §4.5 Construction Delay: draw only 1 card next turn. A flag, so delays don't stack. */
  delayed: boolean;
}

/** Moves a player can make (ARCHITECTURE §3). */
export type Move =
  /** `district` only for a wild (§4.2): which district it joins. */
  | { type: "playProperty"; player: PlayerId; card: CardInstanceId; district?: District["id"] }
  /** §4.3: a Landmark or Icon onto one of your complete districts. */
  | { type: "playUpgrade"; player: PlayerId; card: CardInstanceId; district: District["id"] }
  /** §3.2: move one of your wilds to another district. Free, during your own turn. */
  | { type: "moveWild"; player: PlayerId; card: CardInstanceId; district: District["id"] }
  | { type: "bank"; player: PlayerId; card: CardInstanceId }
  /** §3.2 step 1: take your draw at the start of your turn. The only legal move in the Draw phase. */
  | { type: "draw"; player: PlayerId }
  | { type: "endTurn"; player: PlayerId }
  | { type: "discard"; player: PlayerId; card: CardInstanceId }
  /** §4.6: `target` only for Wild Rent; `hike` is a Rent Hike played with it (§4.5). */
  | {
      type: "playRent";
      player: PlayerId;
      card: CardInstanceId;
      district: District["id"];
      target?: PlayerId;
      hike?: CardInstanceId;
    }
  /**
   * §4.5 actions. `target` for every action that targets someone; `take` is the target's property
   * (Buyout, Swap Meet), `give` is yours (Swap Meet), `district` is the set taken (Hostile Takeover).
   */
  | {
      type: "playAction";
      player: PlayerId;
      card: CardInstanceId;
      target?: PlayerId;
      take?: CardInstanceId;
      give?: CardInstanceId;
      district?: District["id"];
    }
  /** §3.6: accept the awaited action, or play an Appeal from your hand against it. */
  | { type: "respond"; player: PlayerId; appeal?: CardInstanceId }
  /** §3.6: change your auto-pass preference. Always legal, never a play, not listed by legalMoves. */
  | { type: "setPref"; player: PlayerId; autoPass?: boolean; autoPay?: boolean }
  /** §3.4: any mix of bank and tableau cards toward the awaited debt. */
  | { type: "pay"; player: PlayerId; cards: CardInstanceId[] };

export type GameEvent =
  | { type: "turnStarted"; player: PlayerId; turn: number; round: number }
  | { type: "cardsDrawn"; player: PlayerId; count: number }
  | { type: "deckReshuffled"; cards: number }
  | { type: "propertyPlayed"; player: PlayerId; card: CardInstanceId }
  | { type: "banked"; player: PlayerId; card: CardInstanceId }
  | { type: "upgradePlayed"; player: PlayerId; card: CardInstanceId; district: District["id"] }
  | { type: "wildMoved"; player: PlayerId; card: CardInstanceId; district: District["id"] }
  | { type: "discarded"; player: PlayerId; card: CardInstanceId }
  | {
      type: "rentCharged";
      player: PlayerId;
      card: CardInstanceId;
      district: District["id"];
      amount: number;
      debtors: PlayerId[];
    }
  | { type: "actionPlayed"; player: PlayerId; card: CardInstanceId; target?: PlayerId }
  | { type: "paid"; debtor: PlayerId; creditor: PlayerId; cards: CardInstanceId[] }
  | { type: "debtSettled"; debtor: PlayerId; creditor: PlayerId; forgiven: number }
  | { type: "autoResolved"; player: PlayerId; kind: "pay" | "respond" }
  | { type: "responded"; player: PlayerId; appeal: boolean }
  | {
      type: "actionResolved";
      attacker: PlayerId;
      target: PlayerId;
      card: CardInstanceId;
      cancelled: boolean;
      /** What the action does (or would have done), so logs can name what was taken. */
      effect: Effect;
    }
  | { type: "prefSet"; player: PlayerId; autoPass?: boolean; autoPay?: boolean }
  | { type: "gameOver"; result: PlayerId | "stall" };

/** What a targeted action does to one target if it stands (§4.5–4.6). */
export type Effect =
  | { kind: "debt"; amount: number }
  | { kind: "delay" }
  | { kind: "buyout"; take: CardInstanceId }
  | { kind: "swap"; take: CardInstanceId; give: CardInstanceId }
  | { kind: "takeover"; district: District["id"] };

/**
 * Work waiting on a player, oldest first (ARCHITECTURE §4.1–4.2): a debt to pay (§3.4), or a
 * targeted action to respond to (§3.6). `appeals` counts Appeals played so far; `awaiting` is
 * the target when it's even and the attacker when it's odd.
 */
export type PendingStep =
  | { type: "debt"; debtor: PlayerId; creditor: PlayerId; amount: number }
  | {
      type: "response";
      card: CardInstanceId;
      attacker: PlayerId;
      target: PlayerId;
      awaiting: PlayerId;
      appeals: number;
      effect: Effect;
    };

/** ARCHITECTURE §4.1. A turn starts in `draw`, waiting for the player to take their cards. */
export type Phase = "draw" | "play" | "respond" | "pay" | "discard" | "gameOver";

/** Everything is plain JSON, so a game can be saved, replayed or diffed (ARCHITECTURE §3). */
export interface GameState {
  rules: RuleSet;
  /** Card definitions for every instance in this game. */
  cards: Record<CardInstanceId, Card>;
  districts: Record<District["id"], District>;
  players: PlayerState[];
  /** Draw pile; index 0 is the top. */
  deck: CardInstanceId[];
  discard: CardInstanceId[];
  currentPlayer: PlayerId;
  /** The first player; a round ends when the turn comes back to them (SPEC §3.8). */
  startingPlayer: PlayerId;
  phase: Phase;
  /** Set when the game ends: the winner, or "stall" at the round limit. */
  result: PlayerId | "stall" | null;
  playsRemaining: number;
  pending: PendingStep[];
  /** Wilds moved this turn: each wild can be moved once per turn (§3.2). */
  wildsMoved: CardInstanceId[];
  rng: RngState;
  turn: number;
  round: number;
}
