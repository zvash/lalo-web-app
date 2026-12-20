// src/features/timeline/ui/MessageActions.tsx — E13: a disclosure inside the row
export function MessageActions({
  messageKey,
  onAction,
}: {
  readonly messageKey: string;
  readonly onAction: MouseEventHandler<HTMLButtonElement>;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };
  const escape = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Escape' && open) close();
  };
  return (
    <div className="flex items-center gap-1">
      <button
        onKeyDown={escape}
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t('timeline.moreActions')}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className="rounded px-1 text-ink-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100"
      >
        <span aria-hidden="true">⋯</span>
      </button>
      {open && (
        <div id={panelId} className="flex gap-2 text-sm">
          <button
            onKeyDown={escape}
            type="button"
            data-action="edit"
            data-key={messageKey}
            onClick={(e) => {
              setOpen(false);
              onAction(e);
            }}
            className="text-accent underline"
          >
            {t('timeline.edit')}
          </button>
          <button
            onKeyDown={escape}
            type="button"
            data-action="delete"
            data-key={messageKey}
            onClick={(e) => {
              setOpen(false);
              onAction(e);
            }}
            className="text-danger underline"
          >
            {t('timeline.delete')}
          </button>
        </div>
      )}
    </div>
  );
}

import { useState, useRef, useId, type MouseEventHandler } from 'react';
import { useTranslation } from 'react-i18next';
