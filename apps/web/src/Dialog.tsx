import { type ReactNode, useEffect, useRef } from "react";

/**
 * A modal panel (#61): a dialog on wide screens, a bottom sheet on phones. The browser traps focus
 * in it; on close, focus goes back to the control that opened it (#115). Esc calls `onClose`;
 * without one the dialog can't be dismissed (a payment or response the game is waiting on).
 * `drawer` slides it in from the right edge instead (the menu and the log).
 */
export function Dialog(props: {
  label: string;
  onClose?: () => void;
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
      {props.children}
    </dialog>
  );
}
