import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  cardCentre,
  dwelled,
  dwellOver,
  LONG_PRESS_MS,
  NO_DWELL,
  PRESS_SLOP,
  type Zone,
  zoneAt,
} from "./touch-drag";

/** Pointer travel (px) that turns a press into a drag; less is a click. */
export const DRAG_THRESHOLD = 4;

export interface Drag {
  card: string;
  /** Where the card is drawn: the pointer, or for touch the card's centre, lifted off the finger. */
  x: number;
  y: number;
  /** The valid target under the pointer (mouse) or under the card's centre (touch). */
  hover: string | null;
}

/** Every drop zone on screen with its box, for the touch hit test. */
const zonesOf = (ids: ReadonlySet<string>): Zone[] =>
  [...document.querySelectorAll<HTMLElement>("[data-drop-id]")].flatMap((el) => {
    const id = el.getAttribute("data-drop-id") ?? "";
    return ids.has(id) ? [{ id, rect: el.getBoundingClientRect() }] : [];
  });

/** A pointer held down on a hand card. `moved` is true once it is a drag. */
interface Press {
  card: string;
  id: number;
  touch: boolean;
  /** Where it went down, and where it is now. */
  ox: number;
  oy: number;
  x: number;
  y: number;
  moved: boolean;
  timer?: ReturnType<typeof setTimeout>;
}

/** The drop target id under a point, if any. */
export const targetAt = (x: number, y: number): string | null =>
  document.elementFromPoint?.(x, y)?.closest("[data-drop-id]")?.getAttribute("data-drop-id") ??
  null;

/**
 * Dragging a hand card (#119, #121). Pointer events only. A mouse drags at once; a finger needs a
 * long press (so scrolling still works), rides above the fingertip, is judged by the card's
 * centre, and its release counts only on a zone hovered for `DWELL_MS`. Releasing on a valid target
 * calls `onDrop(card, target)`; anywhere else, or Esc, cancels and calls nothing. A press that
 * never moves `DRAG_THRESHOLD` px stays a click.
 */
export function useCardDrag(
  enabled: boolean,
  targetsFor: (card: string) => ReadonlySet<string>,
  onDrop: (card: string, target: string) => void,
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<Press | null>(null);
  const dwell = useRef(NO_DWELL);
  const swallow = useRef(false);
  const end = useCallback(() => {
    clearTimeout(press.current?.timer);
    press.current = null;
    dwell.current = NO_DWELL;
    setDrag(null);
  }, []);
  useEffect(() => {
    if (!drag) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && end();
    // Once a finger is dragging a card, the page must not scroll under it.
    const stop = (e: TouchEvent) => e.cancelable && press.current?.touch && e.preventDefault();
    window.addEventListener("keydown", esc);
    window.addEventListener("touchmove", stop, { passive: false });
    return () => {
      window.removeEventListener("keydown", esc);
      window.removeEventListener("touchmove", stop);
    };
  }, [drag, end]);
  /** The valid target at a point: under the pointer, or for touch under the lifted card. */
  const hit = (card: string, x: number, y: number, touch: boolean) => {
    const valid = targetsFor(card);
    if (touch) return zoneAt(zonesOf(valid), x, y);
    const id = targetAt(x, y);
    return id !== null && valid.has(id) ? id : null;
  };
  const show = (p: Press, x: number, y: number) => {
    const at = p.touch ? cardCentre(x, y) : { x, y };
    const hover = hit(p.card, at.x, at.y, p.touch);
    dwell.current = dwellOver(dwell.current, hover, performance.now());
    setDrag({ card: p.card, x: at.x, y: at.y, hover });
  };
  /** Handlers for the button of one hand card. */
  const bind = (card: string) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      const touch = e.pointerType === "touch";
      if (!enabled || (!touch && (e.pointerType !== "mouse" || e.button !== 0))) return;
      // One press at a time: extra fingers are ignored.
      if (press.current || (touch && !e.isPrimary)) return;
      const p: Press = {
        card,
        id: e.pointerId,
        touch,
        ox: e.clientX,
        oy: e.clientY,
        x: e.clientX,
        y: e.clientY,
        moved: false,
      };
      press.current = p;
      if (touch)
        p.timer = setTimeout(() => {
          p.moved = true;
          show(p, p.x, p.y);
        }, LONG_PRESS_MS);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (p.touch) {
        // Moving before the long press is a scroll or a swipe: not a drag.
        if (p.moved) show(p, p.x, p.y);
        else if (Math.hypot(p.x - p.ox, p.y - p.oy) >= PRESS_SLOP) end();
        return;
      }
      if (!p.moved && Math.hypot(p.x - p.ox, p.y - p.oy) < DRAG_THRESHOLD) return;
      p.moved = true;
      show(p, p.x, p.y);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      // A finger commits only on the zone it has dwelt on; a mouse, where it is released.
      const target = p.touch
        ? dwelled(dwell.current, performance.now())
        : hit(card, e.clientX, e.clientY, false);
      end();
      if (!p.moved) return;
      // The click that follows a drag must not select the card.
      swallow.current = true;
      setTimeout(() => {
        swallow.current = false;
      }, 0);
      if (target) onDrop(card, target);
    },
    onPointerCancel: end,
    onContextMenu: (e: React.MouseEvent) => {
      if (press.current?.touch) e.preventDefault();
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (!swallow.current) return;
      e.preventDefault();
      e.stopPropagation();
    },
  });
  return { drag, bind: enabled ? bind : undefined };
}
