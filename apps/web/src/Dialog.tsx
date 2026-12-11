import { type ReactNode, useEffect, useRef } from "react";
import "./dialog.css";

/**
 * A modal panel (#61): a dialog on wide screens, a bottom sheet on phones. The browser traps focus
 * in it; on close, focus goes back to the control that opened it (#115). Esc calls `onClose`;
 * without one the dialog can't be dismissed (a payment or response the game is waiting on).
 * `drawer` slides it in from the right edge instead (the menu and the log).
 *
 * The header (title and an X in the top-right corner, #238) sits outside the scrolling body so the
 * X never scrolls away. `onMinimize` gives a must-answer box an X that hides it for a look at the
 * table (a chip on the table bar brings it back); the box is never dismissed without an answer.
 */
export function Dialog(props: {
  label: string;
  onClose?: (() => void) | undefined;
  onMinimize?: (() => void) | undefined;
  /** The heading when it should differ from the accessible `label`. */
  title?: string;
  drawer?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    // A ring comes back only if the opener had one: not after a mouse or touch click (#220).
    const ring = opener instanceof HTMLElement && opener.matches(":focus-visible");
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ focusVisible: ring } as FocusOptions);
    };
  }, []);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Esc already closes it (onCancel); the click is only the backdrop
    <dialog
      ref={ref}
      className={props.drawer ? "sheet drawer" : "sheet"}
      aria-label={props.label}
      onClick={(e) => {
        // A click on the backdrop (the dialog's own box, outside its padding box) dismisses it.
        const box = e.currentTarget.getBoundingClientRect();
        const outside =
          e.clientX < box.left ||
          e.clientX > box.right ||
          e.clientY < box.top ||
          e.clientY > box.bottom;
        if (e.target === e.currentTarget && outside) props.onClose?.();
      }}
      onCancel={(e) => {
        e.preventDefault();
        props.onClose?.();
      }}
    >
      <header className="sheet__head">
        <h2 className="sheet__title">{props.title ?? props.label}</h2>
        {(props.onClose ?? props.onMinimize) && (
          <button
            type="button"
            className="sheet__x"
            aria-label={props.onClose ? "Close" : "Minimize"}
            onClick={props.onClose ?? props.onMinimize}
          >
            <span aria-hidden="true">{props.onClose ? "✕" : "–"}</span>
          </button>
        )}
      </header>
      <div className="sheet__body">{props.children}</div>
    </dialog>
  );
}
