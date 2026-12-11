import {
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { nearestTarget } from "./nearest-target";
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
    if (!ids.has(id)) return [];
    const rect = el.getBoundingClientRect();
    // The enlarged lit zone of a target (#193) counts as part of it.
    const reach = el.querySelector(".drop-reach")?.getBoundingClientRect();
    if (!reach) return [{ id, rect }];
    return [
      {
        id,
        rect: {
          left: Math.min(rect.left, reach.left),
          top: Math.min(rect.top, reach.top),
          right: Math.max(rect.right, reach.right),
          bottom: Math.max(rect.bottom, reach.bottom),
        },
      },
    ];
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
  /** Drop zones measured for the touch hit test; cleared on scroll or resize, measured on next use. */
  zones?: Zone[] | undefined;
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
  /** A real drag released on no legal target (#235): where it ended, for a reason to show. */
  onMiss?: (card: string, over: string | null) => void,
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<Press | null>(null);
  const dwell = useRef(NO_DWELL);
  const swallow = useRef(false);
  /** What was last given to `setDrag`, so an unchanged hover is not rendered again. */
  const shown = useRef<Drag | null>(null);
  /** Where the ghost was last rendered (its left/top), and the pending animation frame. */
  const base = useRef({ x: 0, y: 0 });
  const frame = useRef(0);
  /** Moves the ghost by a transform on the element: no React render per pointer move. */
  const place = () => {
    frame.current = 0;
    const p = press.current;
    const ghost = document.querySelector<HTMLElement>(".drag-ghost");
    if (!p || !ghost) return;
    const at = p.touch ? cardCentre(p.x, p.y) : { x: p.x, y: p.y };
    ghost.style.transform = `translate(${at.x - base.current.x}px, ${at.y - base.current.y}px) translate(-50%, -50%) rotate(-3deg)`;
  };
  /**
   * Blocks page scroll once a finger has lifted a card. It is added when the finger goes down, not
   * when the drag starts: WebKit ignores a `touchmove` listener added after `touchstart`. Before the
   * long press `moved` is false, so a quick swipe still scrolls.
   */
  const stop = useRef((e: TouchEvent) => {
    if (e.cancelable && press.current?.touch && press.current.moved) e.preventDefault();
  }).current;
  const end = useCallback(() => {
    window.removeEventListener("touchmove", stop);
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    clearTimeout(press.current?.timer);
    press.current = null;
    dwell.current = NO_DWELL;
    shown.current = null;
    setDrag(null);
  }, [stop]);
  useEffect(() => () => window.removeEventListener("touchmove", stop), [stop]);
  // Dragging switched off (the turn moved on, a prompt opened): nothing stays held (#194).
  useEffect(() => {
    if (!enabled) end();
  }, [enabled, end]);
  useEffect(() => {
    if (!drag) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && end();
    // A drag also ends when the window loses focus, or when the release or cancel never reached the
    // card (it was removed, or the pointer left the page): otherwise the drop zones stay lit (#194).
    const lost = () => end();
    // Another finger lifting is not this drag's release.
    const released = (e: globalThis.PointerEvent) => {
      if (e.pointerId === (press.current?.id ?? e.pointerId)) end();
    };
    window.addEventListener("blur", lost);
    window.addEventListener("pointerup", released);
    window.addEventListener("pointercancel", released);
    // The drop zones moved: measure them again on the next touch hit test.
    const remeasure = () => {
      if (press.current) press.current.zones = undefined;
    };
    window.addEventListener("keydown", esc);
    window.addEventListener("scroll", remeasure, true);
    window.addEventListener("resize", remeasure);
    return () => {
      window.removeEventListener("blur", lost);
      window.removeEventListener("pointerup", released);
      window.removeEventListener("pointercancel", released);
      window.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", remeasure, true);
      window.removeEventListener("resize", remeasure);
    };
  }, [drag, end]);
  // A render rebases the ghost on the pointer, so the transform is back to zero.
  useLayoutEffect(() => {
    if (drag) {
      base.current = { x: drag.x, y: drag.y };
      place();
    }
  });
  /** The valid target at a point: under the pointer, or for touch under the lifted card. */
  const hit = (card: string, x: number, y: number, touch: boolean) => {
    const valid = targetsFor(card);
    if (touch) {
      const p = press.current;
      if (!p) return zoneAt(zonesOf(valid), x, y);
      p.zones ??= zonesOf(valid);
      return zoneAt(p.zones, x, y);
    }
    const id = targetAt(x, y);
    if (id !== null && valid.has(id)) return id;
    // A near miss still lands on the nearest legal target (#193).
    return nearestTarget(zonesOf(valid), x, y);
  };
  const show = (p: Press, x: number, y: number) => {
    const at = p.touch ? cardCentre(x, y) : { x, y };
    const hover = hit(p.card, at.x, at.y, p.touch);
    dwell.current = dwellOver(dwell.current, hover, performance.now());
    // Only a new card or a new hovered target re-renders; the ghost otherwise follows by transform.
    if (shown.current?.card === p.card && shown.current.hover === hover) {
      if (!frame.current) frame.current = requestAnimationFrame(place);
      return;
    }
    const next = { card: p.card, x: at.x, y: at.y, hover };
    shown.current = next;
    setDrag(next);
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
      if (touch) {
        window.addEventListener("touchmove", stop, { passive: false });
        p.timer = setTimeout(() => {
          p.moved = true;
          show(p, p.x, p.y);
        }, LONG_PRESS_MS);
      }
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
      else {
        const at = p.touch ? cardCentre(e.clientX, e.clientY) : { x: e.clientX, y: e.clientY };
        onMiss?.(card, targetAt(at.x, at.y));
      }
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
  // Always bound: a drop that opens a prompt turns `enabled` off, and the click that ends the press must
  // still reach `onClickCapture`. A new press is refused in `onPointerDown` while disabled.
  return { drag, bind, cancel: end };
}
