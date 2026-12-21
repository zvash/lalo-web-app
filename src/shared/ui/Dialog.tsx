// src/shared/ui/Dialog.tsx
import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface DialogProps {
  readonly open: boolean;
  /** Esc, a Cancel button or the browser closed it. The parent then sets `open` to false. */
  readonly onClose: () => void;
  readonly title: ReactNode;
  readonly description?: ReactNode;
  /** While a request runs, Esc does not close the dialog. */
  readonly busy?: boolean;
  /** The element to focus when the dialog opens (default: the browser picks the first control). */
  readonly initialFocus?: RefObject<HTMLElement | null>;
  /** Where focus goes when the opener no longer exists (for example its row was removed). */
  readonly fallbackFocus?: RefObject<HTMLElement | null> | undefined;
  readonly children: ReactNode;
}

/**
 * A modal dialog (TRD 8.8, D4). showModal() puts it in the top layer, makes the page behind inert and closes it on
 * Esc. This component adds: the `open` prop decides; Tab wraps at both ends (Q9); focus goes back to the opener or to
 * `fallbackFocus`. The content renders only while open, so a form inside starts fresh each time.
 */
export function Dialog(props: DialogProps) {
  const { open, onClose, busy = false, initialFocus, fallbackFocus } = props;
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  /** F6: a control inside handled Esc itself (a combobox closed its list): the dialog stays open (G1). */
  const escapeHandled = useRef(false);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (open && !dialog.open) {
      opener.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal(); // the browser focuses the first control …
      initialFocus?.current?.focus(); // … unless the caller named one
    } else if (!open && dialog.open) {
      dialog.close(); // fires `close` → restoreFocus()
    }
  }, [open, initialFocus]); // a ref object from useRef never changes, so this runs when `open` changes

  function restoreFocus(): void {
    const target = opener.current?.isConnected === true ? opener.current : fallbackFocus?.current;
    opener.current = null;
    target?.focus();
  }

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    function wrapTab(event: KeyboardEvent): void {
      if (event.key !== 'Tab' || ref.current === null) return;
      const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) =>
        item.checkVisibility(),
      );
      const first = items[0];
      const last = items.at(-1);
      if (!first || !last) {
        event.preventDefault();
        return;
      }
      if (!items.some((item) => item === document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    // React handles keys at the root, after this element's own listeners: watch on window (the last stop of the
    // bubble) whether a child called preventDefault() on Esc. Chromium then may still fire `cancel` in the same task.
    function noteHandledEscape(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || !event.defaultPrevented) return;
      escapeHandled.current = true;
      setTimeout(() => {
        escapeHandled.current = false; // a later task: the `cancel` of this key press has run by then
      }, 0);
    }

    dialog.addEventListener('keydown', wrapTab);
    window.addEventListener('keydown', noteHandledEscape);
    return () => {
      dialog.removeEventListener('keydown', wrapTab);
      window.removeEventListener('keydown', noteHandledEscape);
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={props.description === undefined ? undefined : descriptionId}
      onCancel={(event) => {
        event.preventDefault(); // React decides: the parent sets open=false
        if (!busy && !escapeHandled.current) onClose();
      }}
      onClose={() => {
        restoreFocus();
        if (open) onClose(); // the browser closed it on its own (see Common mistakes): tell the parent
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/40"
    >
      {open && (
        <div className="flex flex-col gap-4 p-5">
          <h2 id={titleId} className="text-lg font-semibold">
            {props.title}
          </h2>
          {props.description !== undefined && (
            <div id={descriptionId} className="text-ink-muted">
              {props.description}
            </div>
          )}
          {props.children}
        </div>
      )}
    </dialog>
  );
}
