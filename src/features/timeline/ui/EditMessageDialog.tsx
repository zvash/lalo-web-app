// src/features/timeline/ui/EditMessageDialog.tsx — Q14
export function EditMessageDialog({
  initialText,
  onSave,
  onClose,
  fallbackFocus,
}: {
  readonly initialText: string;
  readonly onSave: (text: string) => void;
  readonly onClose: () => void;
  readonly fallbackFocus: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(initialText);
  const prepared = prepareMessageText(text); // the same rules as a send (backend TRD 12.7)
  const changed = prepared.text !== initialText.replace(/\r\n?/g, '\n');
  return (
    <Dialog open onClose={onClose} title={t('timeline.editTitle')} fallbackFocus={fallbackFocus}>
      <form
        method="dialog"
        onSubmit={(event) => {
          event.preventDefault();
          if (prepared.canSend && changed) {
            onSave(prepared.text);
            onClose();
          }
        }}
      >
        <TextAreaField
          label={t('timeline.editField')}
          value={text}
          dir="auto"
          rows={4}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
        <div className="mt-3 flex justify-end gap-3">
          <button type="button" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={!prepared.canSend || !changed}
            className="rounded bg-accent px-3 py-2 text-on-accent disabled:opacity-60"
          >
            {t('timeline.save')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, TextAreaField } from '@/shared/ui';
import { prepareMessageText } from '@/shared/lib/message-text';
