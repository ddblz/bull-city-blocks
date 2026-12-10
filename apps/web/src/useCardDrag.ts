import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";

/** Pointer travel (px) that turns a press into a drag; less is a click. */
export const DRAG_THRESHOLD = 4;

export interface Drag {
  card: string;
  x: number;
  y: number;
  /** The valid target under the pointer. */
  hover: string | null;
}

/** The drop target id under a point, if any. */
export const targetAt = (x: number, y: number): string | null =>
  document.elementFromPoint?.(x, y)?.closest("[data-drop-id]")?.getAttribute("data-drop-id") ??
  null;

/**
 * Dragging a hand card with the mouse (#119). Pointer events only. Releasing on a valid target
 * calls `onDrop(card, target)`; anywhere else, or Esc, cancels and calls nothing. A press that
 * never moves `DRAG_THRESHOLD` px stays a click.
 */
export function useCardDrag(
  enabled: boolean,
  targetsFor: (card: string) => ReadonlySet<string>,
  onDrop: (card: string, target: string) => void,
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<{ card: string; x: number; y: number; moved: boolean } | null>(null);
  const swallow = useRef(false);
  const end = useCallback(() => {
    press.current = null;
    setDrag(null);
  }, []);
  useEffect(() => {
    if (!drag) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && end();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [drag, end]);
  const hit = (card: string, x: number, y: number) => {
    const id = targetAt(x, y);
    return id !== null && targetsFor(card).has(id) ? id : null;
  };
  /** Handlers for the button of one hand card. */
  const bind = (card: string) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!enabled || e.pointerType !== "mouse" || e.button !== 0) return;
      press.current = { card, x: e.clientX, y: e.clientY, moved: false };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      if (!p) return;
      if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_THRESHOLD) return;
      p.moved = true;
      setDrag({ card, x: e.clientX, y: e.clientY, hover: hit(card, e.clientX, e.clientY) });
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const p = press.current;
      end();
      if (!p?.moved) return;
      // The click that follows a drag must not select the card.
      swallow.current = true;
      setTimeout(() => {
        swallow.current = false;
      }, 0);
      const target = hit(card, e.clientX, e.clientY);
      if (target) onDrop(card, target);
    },
    onPointerCancel: end,
    onClickCapture: (e: React.MouseEvent) => {
      if (!swallow.current) return;
      e.preventDefault();
      e.stopPropagation();
    },
  });
  return { drag, bind: enabled ? bind : undefined };
}
