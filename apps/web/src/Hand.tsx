import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Face, MoveButton } from "./Cards";
import { faceModel } from "./card-face";
import { fanLayout } from "./fan-layout";
import { usePhone } from "./layout-mode";
import type { MoveGroups } from "./move-groups";
import { bankText } from "./outcomes";
import type { Move, View } from "./types";

/** Card sizes in px for the fan: the phone's small tab, and a full card (8rem wide, 5:7). */
const TAB = { w: 59, h: 70 };
const FULL = { w: 128, h: 179 };

/** The width of an element, kept up to date; the window's width until it has been measured. */
function useWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(() =>
    typeof window === "undefined" ? 640 : window.innerWidth,
  );
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth || window.innerWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return width;
}

/** Your hand (#58, #118): a fan. Hover, focus or selection lifts a card; the selected card is shown whole above. */
export function Hand(props: {
  ids: readonly string[];
  view: View;
  groups: MoveGroups;
  selected: string | null;
  /** The card whose multi-step move is being chosen. */
  open: string | null;
  onSelect: (id: string) => void;
  onPlay: (m: Move) => void;
  /** The "Play as…", "Charge rent" … button for a card, if it has choices to make. */
  flowButton: (id: string) => ReactNode;
  /** Starts the card's multi-step move (what the flow button does). */
  onFlow?: (id: string) => void;
  /** End turn sits with the card's moves, so on a phone one bar holds every action. */
  endTurn?: ReactNode;
  /** Pointer handlers that let a card be dragged (#119), and the card being dragged. */
  bind?: ((id: string) => Record<string, unknown>) | undefined;
  lifted?: string | undefined;
  /** Enter on the selected card: start choosing its target with the arrow keys (#121). */
  onAim?: ((id: string) => boolean) | undefined;
}) {
  const { groups, selected } = props;
  const phone = usePhone();
  const card = selected ? props.view.cards[selected] : undefined;
  const detail = card && faceModel(card, props.view);
  const moves = selected ? groups.hand[selected] : undefined;
  const discard = selected ? groups.discard[selected] : undefined;
  const flow = selected ? props.flowButton(selected) : null;
  const fanRef = useRef<HTMLUListElement>(null);
  const frame = useWidth(fanRef);
  const size = phone ? TAB : FULL;
  const fan = fanLayout({
    count: props.ids.length,
    frame,
    cardWidth: size.w,
    cardHeight: size.h,
    pivot: size.h * 1.6,
  });
  const [cursor, setCursor] = useState(0);
  /** The Enter menu (#120): Play or Bank, for a selected card that can go either way. */
  const [menu, setMenu] = useState(false);
  const both = Boolean(moves?.bank && (moves.play || flow));
  useEffect(() => {
    if (!selected || !both) setMenu(false);
  }, [selected, both]);
  const at = Math.min(cursor, props.ids.length - 1);
  /** Arrow keys move through the hand; Enter (or Space) on the focused card selects it. */
  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const last = props.ids.length - 1;
    const to =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? Math.min(at + 1, last)
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? Math.max(at - 1, 0)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (to === null) return;
    e.preventDefault();
    setCursor(to);
    fanRef.current?.querySelectorAll<HTMLButtonElement>(".card-select")[to]?.focus();
  };
  return (
    <section className="hand" aria-labelledby="hand-h">
      <h2 id="hand-h">Your hand ({props.ids.length})</h2>
      {selected && (
        <div className="hand-held">
          {both && (
            <div className="hand-held__side hand-held__side--play">
              {moves?.play ? (
                <MoveButton move={moves.play} label="Play" onPlay={props.onPlay} />
              ) : (
                flow
              )}
            </div>
          )}
          <div aria-hidden="true">
            <Face id={selected} view={props.view} selected />
          </div>
          {both && moves?.bank && (
            <div className="hand-held__side hand-held__side--bank">
              <MoveButton
                move={moves.bank}
                label={`Bank ${bankText(selected, props.view).replace(", ", " · ")}`}
                onPlay={props.onPlay}
              />
            </div>
          )}
        </div>
      )}
      {menu && selected && moves?.bank && (
        <div className="hand-menu" role="menu" aria-label="Play or bank this card">
          <button
            type="button"
            role="menuitem"
            // biome-ignore lint/a11y/noAutofocus: the menu was just opened with Enter
            autoFocus
            onClick={() => {
              setMenu(false);
              if (moves.play) props.onPlay(moves.play);
              else props.onFlow?.(selected);
            }}
          >
            Play
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenu(false);
              if (moves.bank) props.onPlay(moves.bank);
            }}
          >
            Bank {bankText(selected, props.view)}
          </button>
          {props.onAim && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenu(false);
                props.onAim?.(selected);
              }}
            >
              Choose a target…
            </button>
          )}
        </div>
      )}
      <ul
        ref={fanRef}
        className="hand-fan"
        style={{ height: fan.height + (phone ? 8 : 24) }}
        onKeyDown={onKeyDown}
      >
        {props.ids.map((id, i) => {
          const slot = fan.slots[i];
          return (
            <li
              key={id}
              className={
                [selected === id && "is-selected", props.lifted === id && "is-lifted"]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              style={
                {
                  "--x": `${slot?.left ?? 0}px`,
                  "--x0": `${slot?.flatLeft ?? 0}px`,
                  "--y": `${slot?.drop ?? 0}px`,
                  "--rot": `${slot?.rotate ?? 0}deg`,
                  "--pivot": `${size.h * 1.6}px`,
                  zIndex: slot?.z ?? 1,
                } as React.CSSProperties
              }
            >
              <button
                type="button"
                className="card-select"
                tabIndex={i === at ? 0 : -1}
                aria-pressed={selected === id}
                onClick={() => {
                  setCursor(i);
                  props.onSelect(id);
                }}
                onFocus={() => setCursor(i)}
                onKeyDown={(e) => {
                  // Enter on the selected card opens the Play / Bank menu.
                  if (e.key === "Enter" && selected === id && both) {
                    e.preventDefault();
                    setMenu(true);
                  } else if (e.key === "Enter" && selected === id && props.onAim?.(id)) {
                    e.preventDefault();
                  } else if (e.key === "Escape") setMenu(false);
                }}
                {...props.bind?.(id)}
              >
                <Face
                  id={id}
                  view={props.view}
                  selected={selected === id || props.open === id}
                  tab={phone}
                />
              </button>
            </li>
          );
        })}
      </ul>
      <section className="hand-actions" aria-label="Moves for the selected card">
        {selected === null && <p className="status">Select a card to play, bank or discard it.</p>}
        {detail && (
          <p className="card-detail">
            <strong>{detail.name}</strong>
            <span>
              {[
                ...new Set([
                  detail.tag,
                  ...(detail.band.length ? detail.band.map((b) => b.text) : [detail.bandText]),
                  detail.value,
                ]),
              ]
                .filter((x) => x !== detail.name)
                .join(" · ")}
            </span>
            {detail.lines.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
        )}
        {!both && moves?.play && (
          <MoveButton move={moves.play} label="Play" onPlay={props.onPlay} />
        )}
        {!both && flow}
        {!both && moves?.bank && (
          <MoveButton
            move={moves.bank}
            label={`Bank ${bankText(selected ?? "", props.view)}`}
            onPlay={props.onPlay}
          />
        )}
        {discard && <MoveButton move={discard} label="Discard" onPlay={props.onPlay} />}
        {selected !== null && !moves && !discard && !flow && (
          <p className="status">No moves for this card right now.</p>
        )}
        {props.endTurn}
      </section>
    </section>
  );
}
