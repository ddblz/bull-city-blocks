import type { ClientMessage, LobbyView } from "@bull-city-blocks/room";
import { useEffect, useRef, useState } from "react";
import { BuildsMap } from "./BuildsMap";
import { MoveButton } from "./Cards";
import { Chooser, PaymentPanel, ResponsePanel } from "./Choices";
import { cardLabel, districtName } from "./card";
import { nextStep, PROMPT, targetsPlayer } from "./choice-flows";
import { Districts } from "./Districts";
import { DragGhost, DropPrompt } from "./DropPrompt";
import type { Context } from "./describe-event";
import { DropContext } from "./drop-context";
import { droppedOn, dropTargets, resolveDrop, suggestedTargets, targetName } from "./drop-targets";
import { Hand } from "./Hand";
import { SpeedPopover } from "./LayDown";
import { useFeltTable, usePhone } from "./layout-mode";
import type { ClientState } from "./lobby-state";
import { MapPanel } from "./MapPanel";
import { LogDrawer, LogList, MenuDrawer } from "./Menu";
import { FLOW_LABEL, groupMoves } from "./move-groups";
import { Nav, type Tab } from "./Nav";
import { Opponents } from "./Opponents";
import { outcomeLabels } from "./outcomes";
import { Piles } from "./Piles";
import { RecapPanel } from "./Recap";
import { buildRecap } from "./recap";
import { Seats } from "./Seats";
import { latestSwap, SwapResult } from "./SwapResult";
import { canPickCards, type Picked, pick, selectedCard } from "./selection";
import { useSuggestions } from "./suggestions-setting";
import { TableBar } from "./TableBar";
import { wonWith } from "./table-summary";
import type { Move, StateMessage, View } from "./types";
import { useCardDrag } from "./useCardDrag";
import { usePlayback } from "./usePlayback";
import { YourRow } from "./YourRow";
import "./table.css";

interface Props {
  state: ClientState & { game: StateMessage; lobby: LobbyView };
  send: (msg: ClientMessage) => void;
  /** For the menu (#115): the room's code and link, and how its rules differ from base. */
  room: string;
  link: string;
  changes: string[];
}

/** The game table (#37, #38, #41): the view, every move, the clock, the recap, the log and game over. */
export function Table({ state, send, room, link, changes }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [tab, setTab] = useState<Tab>("table");
  const [mapOpen, setMapOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const phone = usePhone();
  const laptop = useFeltTable();
  // The felt table is on every screen now (#123); only dragging stays with the laptop and tablet.
  const felt = laptop || phone;
  const [recapOpen, setRecapOpen] = useState(true);
  /** The must-answer box (payment or response) tucked away to look at the table (#238), by its key. */
  const [tucked, setTucked] = useState<string | null>(null);
  /** The cards picked for a payment, kept while its box is minimized (#238). */
  const [paid, setPaid] = useState<{ key: string | null; ids: string[] }>({ key: null, ids: [] });
  // Each (re)connect brings a fresh recap, shown until it's closed.
  useEffect(() => setRecapOpen(state.recap.length > 0), [state.recap]);
  const { lobby } = state;
  // Swaps already in the log when this table opened are history, not news (#245).
  const seenSwaps = useRef(state.log.at(-1)?.seq ?? -1);
  const [swapShown, setSwapShown] = useState(-1);
  const nameOf = (player: string) => lobby.seats.find((s) => s.player === player)?.name ?? player;
  // #99: other players' plays are laid down before the board shows their effect.
  const playback = usePlayback(state.game, state.seat, (g) => ({
    viewer: g.view.viewer,
    playerName: nameOf,
    card: (id) => g.view.cards[id] ?? state.cards[id],
    districtName: (id) => districtName(id, g.view),
  }));
  // While playback runs nothing is yours to play yet: no stale moves.
  const game = playback.busy ? { ...playback.shown, legal: [] } : playback.shown;
  const over = playback.busy ? null : state.over;
  const log = state.log.filter((e) => e.seq <= playback.seq);
  const { view } = game;
  const swap = latestSwap(log, Math.max(seenSwaps.current, swapShown));
  const seatName = (seat: number) => lobby.seats[seat]?.name ?? `Seat ${seat + 1}`;
  const play = (move: Move) => send({ type: "intent", move });
  const groups = groupMoves(game.legal);
  const endTurn = groups.endTurn && (
    <MoveButton move={groups.endTurn} label="End turn" onPlay={play} primary />
  );
  const me = view.players.find((p) => p.id === view.viewer);
  const myMove = game.awaiting?.seat === state.seat;
  // Nothing is selected or lit unless the room waits on you to play or discard (#194).
  const live = canPickCards(game.awaiting, state.seat, playback.busy);
  const selected = live ? selectedCard(picked, view.turn, me?.hand ?? []) : null;
  // Something needs you (your move, a payment, a response): bring the table back into view.
  useEffect(() => {
    if (myMove) setTab("table");
  }, [myMove]);
  // The turn is announced once, when it becomes yours (#237); the pill itself is plain text.
  const myTurnNo = myMove ? view.turn : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `say` is stable and only the turn matters.
  useEffect(() => {
    if (myTurnNo !== null) say("Your turn");
  }, [myTurnNo]);
  const awaited = game.awaiting ? (lobby.seats[game.awaiting.seat]?.player ?? null) : null;
  const ctx: Context = {
    viewer: view.viewer,
    playerName: nameOf,
    card: (id) => view.cards[id] ?? state.cards[id],
    districtName: (id) => districtName(id, view),
  };
  const debt = view.pending[0]?.type === "debt" ? view.pending[0] : null;
  const debtOwed = debt && groups.payable.length > 0 ? debt.amount : 0;
  /** Which must-answer box is up, so minimizing one never hides the next (#238). */
  const answerKey = debtOwed
    ? `pay:${debt?.creditor}:${debtOwed}`
    : groups.accept
      ? `respond:${view.turn}:${view.pending.length}`
      : null;
  // Drag a card (or select one) and its legal targets light up (#119).
  const [hints] = useSuggestions();
  const [askingNow, setAsking] = useState<{ card: string; candidates: Move[] } | null>(null);
  const inHand = (card: string) => me?.hand?.includes(card) ?? false;
  const asking = live && askingNow && inHand(askingNow.card) ? askingNow : null;
  const movesFor = (card: string): Move[] => [
    ...(groups.flows[card] ?? []),
    ...(groups.hand[card]?.play ? [groups.hand[card].play as Move] : []),
  ];
  /** Everything a drop can finish: the play moves, and the bank move (#120). */
  const dropMoves = (card: string): Move[] => [
    ...movesFor(card),
    ...(groups.hand[card]?.bank ? [groups.hand[card].bank as Move] : []),
  ];
  const cardName = (card: string) => view.cards[card]?.name ?? "Card";
  // The live region (#121): what is being played, the choices, the result.
  const [said, say] = useState("");
  const [aimNow, setAim] = useState<{ card: string; target: string; turn: number } | null>(null);
  // Once nothing can be played, what was chosen is forgotten, not just hidden: it must not return (#194).
  useEffect(() => {
    if (!live) {
      setPicked(null);
      setAim(null);
      setAsking(null);
    }
  }, [live]);
  const aim = live && aimNow && aimNow.turn === view.turn && inHand(aimNow.card) ? aimNow : null;
  const dropOn = (card: string, target: string) => {
    const step = resolveDrop(dropMoves(card), view, target);
    const name = cardName(card);
    setAim(null);
    if (step.kind === "done") {
      play(step.move);
      const where = targetName(target, view, nameOf);
      say(
        step.move.type === "bank"
          ? `Banked ${name}`
          : target.startsWith("area:")
            ? `Played ${name}`
            : `Played ${name} on ${where}`,
      );
    } else if (step.kind === "choose") {
      say(`${name}: ${PROMPT[step.field]}`);
      setAsking({ card, candidates: droppedOn(dropMoves(card), view, target) });
    }
  };
  // Why a drop that plays nothing did nothing (#235), shown for a moment and read out.
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(t);
  }, [notice]);
  const drawFirst = !playback.busy && myMove && game.awaiting?.kind === "draw";
  const missed = (card: string, over: string | null) => {
    let why = "";
    if (drawFirst) why = "Draw first";
    else if (over === "area:play" && view.cards[card]?.kind === "rent")
      why = rentReason(view.cards[card], view);
    if (!why) return;
    setNotice(why);
    say(why);
  };
  const { drag, bind, cancel } = useCardDrag(
    (live || drawFirst) && laptop && open === null && asking === null,
    (card) => dropTargets(dropMoves(card), view),
    dropOn,
    missed,
  );
  // A drag whose card has left the hand is over (#194).
  const heldCard = drag?.card;
  const heldGone = heldCard !== undefined && !inHand(heldCard);
  useEffect(() => {
    if (heldGone) cancel();
  }, [heldGone, cancel]);
  const armed = asking || heldGone ? null : (drag?.card ?? aim?.card ?? (laptop ? selected : null));
  const armedMoves = armed ? movesFor(armed) : [];
  const armedDrops = armed ? dropMoves(armed) : [];
  const dropInfo = {
    targets: dropTargets(armedDrops, view),
    suggested: hints ? suggestedTargets(armedMoves, view) : [],
    hover: (heldGone ? null : drag?.hover) ?? aim?.target ?? null,
    dragging: drag !== null && !heldGone,
    labels: armed ? outcomeLabels(armed, armedDrops, view) : {},
    names: Object.fromEntries(
      [...dropTargets(armedDrops, view)].map((id) => [id, targetName(id, view, nameOf)]),
    ),
  };
  /** The card's legal targets that are on screen, in reading order. */
  const aimable = (card: string) => {
    const legal = dropTargets(dropMoves(card), view);
    return [...document.querySelectorAll("[data-drop-id]")]
      .map((el) => el.getAttribute("data-drop-id") ?? "")
      .filter((id, i, all) => legal.has(id) && all.indexOf(id) === i);
  };
  /** Enter on the selected card: choose its target with the arrow keys. False if there is none. */
  const startAim = (card: string): boolean => {
    const first = laptop && open === null && !asking ? aimable(card)[0] : undefined;
    if (first === undefined) return false;
    setAim({ card, target: first, turn: view.turn });
    say(`${cardName(card)}: choose a target. Arrow keys move, Enter plays, Escape cancels.`);
    return true;
  };
  const dragged = drag ? cardName(drag.card) : "";
  useEffect(() => {
    if (dragged) say(`${dragged}: choose a target`);
  }, [dragged]);
  useEffect(() => {
    if (!aim) return;
    const onKey = (e: KeyboardEvent) => {
      const all = aimable(aim.card);
      const at = all.indexOf(aim.target);
      const step = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0;
      if (step !== 0 && all.length > 0) {
        const target = all[(at + step + all.length) % all.length] ?? aim.target;
        setAim({ card: aim.card, target, turn: view.turn });
        say(`${dropInfo.names[target] ?? target}: ${dropInfo.labels[target] ?? ""}`);
      } else if (e.key === "Enter") dropOn(aim.card, aim.target);
      else if (e.key === "Escape") {
        setAim(null);
        say("Cancelled");
      } else return;
      // Handled here: the hand must not also act on the key.
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });
  /** Tap a card, then a lit target: the same drop without dragging. */
  const onTapTarget = (e: React.MouseEvent) => {
    if (!armed || drag || !(e.target instanceof Element)) return;
    const id = e.target.closest("[data-drop-id]")?.getAttribute("data-drop-id");
    if (!id || !dropInfo.targets.has(id)) return;
    e.preventDefault();
    e.stopPropagation();
    dropOn(armed, id);
  };
  const chooser = open === null ? undefined : groups.flows[open];
  // Close the chooser once its card has no legal moves left (the turn moved on).
  useEffect(() => {
    if (open !== null && !chooser) setOpen(null);
  }, [open, chooser]);
  /** Starts a card's multi-step move; one with nothing to choose is sent straight away. */
  const startFlow = (id: string) => {
    const moves = groups.flows[id];
    if (!moves) return;
    const step = nextStep(moves, {});
    if (step.kind === "done" && !targetsPlayer(step.move)) play(step.move);
    // One target-picking experience (#223): the strip over the table; the popup is the phone's sheet.
    // A move that is already settled but targets a player keeps the popup's confirmation.
    else if (laptop && open === null && step.kind === "choose") {
      setAsking({ card: id, candidates: moves });
      say(`${cardName(id)}: ${PROMPT[step.field]}`);
    } else setOpen(id);
  };
  const flowButton = (id: string) => {
    const first = groups.flows[id]?.[0];
    if (!first) return null;
    const start = () => startFlow(id);
    return (
      <button type="button" onClick={start}>
        {FLOW_LABEL[first.type]}
      </button>
    );
  };

  if (over) {
    const winner = over.winner === "stall" ? null : seatName(over.winner);
    const winnerId = over.winner === "stall" ? null : (lobby.seats[over.winner]?.player ?? null);
    const winnerPlayer = view.players.find((p) => p.id === winnerId);
    return (
      <section className="table game-over">
        <h2>Game over</h2>
        <p className="banner winner-banner">
          {winner ? `${winner} wins!` : "Stalled: nobody won before the round limit."}
        </p>
        {winnerPlayer && <p className="won-with">{wonWith(winnerPlayer, view)}</p>}
        <BuildsMap
          view={view}
          winner={over.winner === "stall" ? null : (lobby.seats[over.winner]?.player ?? null)}
          nameOf={nameOf}
        />
        <p>
          Seed <code>{over.seed}</code> · {over.moves.length} moves
        </p>
        <details>
          <summary>Move log</summary>
          <ol className="moves">
            {over.moves.map((m, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the move log never reorders
              <li key={i}>
                {nameOf(m.player)}: {m.type}
                {"card" in m ? ` ${m.card}` : ""}
              </li>
            ))}
          </ol>
        </details>
        <h3>Log</h3>
        <LogList entries={log} ctx={ctx} />
      </section>
    );
  }

  const updates = state.recap.length
    ? buildRecap(state.recap, ctx, view)
        .groups.flatMap((g) => g.items)
        .filter((x) => x.affected).length
    : 0;
  const body = (
    <section
      className="table"
      data-tab={tab}
      data-selected={selected !== null}
      data-armed={armed !== null ? "" : undefined}
      data-drawing={groups.draw ? "" : undefined}
      data-dragging={drag !== null && !heldGone ? "" : undefined}
      onClickCapture={onTapTarget}
    >
      <TableBar
        game={game}
        status={waitingText(game, view, state.seat, nameOf, seatName)}
        updates={updates}
        myTurn={myMove}
        answer={
          answerKey && tucked === answerKey
            ? { label: debtOwed ? `Pay $${debtOwed}` : "Respond", onOpen: () => setTucked(null) }
            : null
        }
        onMenu={() => setMenuOpen(true)}
        onLog={() => setLogOpen(true)}
        onMap={() => setMapOpen(true)}
        onUpdates={state.recap.length > 0 && !recapOpen ? () => setRecapOpen(true) : undefined}
        speed={
          <SpeedPopover
            busy={playback.busy}
            holding={playback.hold}
            speed={playback.speed}
            onSpeed={playback.setSpeed}
            onSkip={playback.skip}
            onContinue={playback.resume}
          />
        }
      />
      <div className="recap-slot">
        {playback.hold && (
          <button type="button" className="primary" onClick={playback.resume}>
            Continue
          </button>
        )}
        {state.recap.length > 0 && !recapOpen && (
          <button type="button" className="recap-banner" onClick={() => setRecapOpen(true)}>
            Since last move{updates > 0 && ` · ${updates} for you`}
          </button>
        )}
        {swap && (
          <SwapResult
            swap={swap}
            view={view}
            nameOf={nameOf}
            onDismiss={() => setSwapShown(swap.seq)}
          />
        )}
        {recapOpen && state.recap.length > 0 && (
          <RecapPanel
            entries={state.recap}
            ctx={ctx}
            view={view}
            onClose={() => setRecapOpen(false)}
          />
        )}
      </div>
      {game.awaiting?.kind === "draw" && (
        <p className="draw-banner" role="status">
          {waitingText(game, view, state.seat, nameOf, seatName)}
        </p>
      )}
      <Piles
        view={view}
        beat={playback.beatNow}
        beatView={playback.upcoming?.view ?? null}
        draw={groups.draw}
        onDraw={play}
      />
      {felt ? (
        <Seats
          view={view}
          nameOf={nameOf}
          awaited={awaited}
          changed={playback.changed}
          flat={phone}
        />
      ) : (
        <Opponents view={view} nameOf={nameOf} awaited={awaited} changed={playback.changed} />
      )}

      {me && (
        <div className="mine">
          {felt ? (
            <YourRow
              player={me.id}
              view={view}
              extra={flowButton}
              changed={playback.changed}
              myTurn={myMove}
              chooserOpen={open !== null}
            />
          ) : (
            <Districts player={me} view={view} extra={flowButton} />
          )}
          {open && chooser && (
            <Chooser
              key={open}
              card={open}
              candidates={chooser}
              view={view}
              nameOf={nameOf}
              onPlay={play}
              onClose={() => setOpen(null)}
            />
          )}
          {groups.accept && tucked !== answerKey && (
            <ResponsePanel
              view={view}
              accept={groups.accept}
              appeal={groups.appeal}
              nameOf={nameOf}
              onPlay={play}
              onMinimize={() => setTucked(answerKey)}
            />
          )}
          {debt && groups.payable.length > 0 && tucked !== answerKey && (
            <PaymentPanel
              key={`${debt.creditor}:${debt.amount}`}
              payable={groups.payable}
              view={view}
              nameOf={nameOf}
              onPlay={play}
              onMinimize={() => setTucked(answerKey)}
              selection={[
                paid.key === answerKey ? paid.ids : [],
                (ids) => setPaid({ key: answerKey, ids }),
              ]}
            />
          )}
          <Hand
            ids={me.hand ?? []}
            view={view}
            groups={groups}
            selected={asking ? null : selected}
            open={open}
            onSelect={(id) => setPicked(pick(selected, id, view.turn))}
            onPlay={play}
            flowButton={flowButton}
            onFlow={startFlow}
            endTurn={endTurn}
            bind={bind}
            lifted={heldGone ? undefined : drag?.card}
            onAim={startAim}
          />
          {asking && (
            <DropPrompt
              card={asking.card}
              candidates={asking.candidates}
              view={view}
              nameOf={nameOf}
              onPlay={(move) => {
                setAsking(null);
                play(move);
              }}
              onCancel={() => setAsking(null)}
            />
          )}
        </div>
      )}

      <Nav tab={tab} onTab={setTab} endTurn={undefined} />
      {menuOpen && (
        <MenuDrawer
          room={room}
          link={link}
          changes={changes}
          ruleset={lobby.ruleset}
          autoPass={me?.prefs?.autoPass ?? false}
          autoPay={me?.prefs?.autoPay ?? false}
          onPref={(pref) => me && play({ type: "setPref", player: me.id, ...pref })}
          onClose={() => setMenuOpen(false)}
        />
      )}
      {logOpen && (
        <LogDrawer
          entries={log}
          ctx={ctx}
          onRecap={state.recap.length > 0 && !recapOpen ? () => setRecapOpen(true) : undefined}
          onClose={() => setLogOpen(false)}
        />
      )}
      {mapOpen && <MapPanel view={view} nameOf={nameOf} onClose={() => setMapOpen(false)} />}
      {drag && !heldGone && <DragGhost drag={drag} view={view} />}
      {notice && <p className="drop-notice">{notice}</p>}
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>
    </section>
  );
  return <DropContext.Provider value={dropInfo}>{body}</DropContext.Provider>;
}

/** Why a rent card dropped in the middle has nothing to charge (#235). */
function rentReason(card: View["cards"][string], view: View): string {
  const named = "districts" in card && Array.isArray(card.districts) ? card.districts : [];
  return named.length > 0
    ? `You need a ${named.map((d: string) => districtName(d, view)).join(" or ")} set to charge rent`
    : "You need a set to charge rent";
}

/** Who the game is waiting on, and why. */
function waitingText(
  game: StateMessage,
  view: View,
  seat: number | null,
  nameOf: (p: string) => string,
  seatName: (s: number) => string,
) {
  if (!game.awaiting) return "";
  const who = game.awaiting.seat === seat ? "You" : seatName(game.awaiting.seat);
  const step = view.pending[0];
  switch (game.awaiting.kind) {
    case "draw":
      return game.awaiting.seat === seat ? "Your turn: draw your cards" : `${who} is about to draw`;
    case "play":
      return `${who}: playing (${view.playsRemaining} plays left)`;
    case "discard":
      return `${who}: discarding down to the hand limit`;
    case "pay":
      return step?.type === "debt"
        ? `${who}: paying $${step.amount} to ${nameOf(step.creditor)}`
        : `${who}: paying`;
    case "respond": {
      const card = step?.type === "response" ? view.cards[step.card] : undefined;
      return step?.type === "response"
        ? `${who}: responding to ${nameOf(step.attacker)}'s ${card ? cardLabel(card, view) : "action"}`
        : `${who}: responding`;
    }
  }
}
