import { useRef, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from './Dialog';
// src/shared/ui/ConfirmDialog.tsx
export function ConfirmDialog(props: {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: ReactNode;
  readonly children?: ReactNode; // the explanation
  readonly confirmLabel: string;
  readonly pendingLabel: string;
  readonly onConfirm: () => void;
  readonly pending: boolean;
  readonly error?: string | undefined; // already translated
  readonly fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title={props.title}
      description={props.children}
      busy={props.pending}
      initialFocus={cancel} // APG: the least destructive action first
      fallbackFocus={props.fallbackFocus}
    >
      {props.error !== undefined && (
        <p role="alert" className="text-danger">
          {props.error}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button
          ref={cancel}
          type="button"
          disabled={props.pending}
          onClick={props.onClose}
          className="rounded-lg border border-line px-4 py-2 font-medium disabled:opacity-60"
        >
          {t('common.cancel')}
        </button>
        <button
          type="button"
          disabled={props.pending}
          onClick={props.onConfirm}
          className="rounded-lg border border-line bg-danger px-4 py-2 font-medium text-on-accent disabled:opacity-60"
        >
          {props.pending ? props.pendingLabel : props.confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
