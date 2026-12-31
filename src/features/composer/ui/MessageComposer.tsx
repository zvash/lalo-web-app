import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { drafts } from '@/shared/lib/drafts';
import { Composer } from './Composer';

export interface EditedMessage {
  readonly messageId: string;
  /** The Markdown at the moment the edit started. */
  readonly text: string;
}

export interface MessageComposerProps {
  readonly workspaceId: string;
  readonly conversationId: string;
  readonly label: string;
  /** The peer left (CHT-12): no new messages. My old messages can still be edited. */
  readonly disabled: boolean;
  readonly onSend: (text: string) => void;
  /** The message in the composer, or null for a new message (F7 Q2). */
  readonly editing: EditedMessage | null;
  readonly onSaveEdit: (messageId: string, text: string) => void;
  readonly onCancelEdit: () => void;
  readonly onEditLast: () => boolean;
}

/**
 * The composer of one conversation: a new message with its draft, or an edit. The two are separate `Composer`s with a
 * different `key`, so an edit never touches the draft: it is still there when the edit ends.
 */
export function MessageComposer(props: MessageComposerProps) {
  const { workspaceId, conversationId, editing, onSaveEdit } = props;
  const { t } = useTranslation();
  // After an edit the caret goes back to the new message. Opening a conversation does not move the focus (TRD 8.8).
  const [edited, setEdited] = useState(false);
  if (editing !== null && !edited) setEdited(true);
  const saveDraft = useCallback(
    (text: string) => {
      drafts.set(workspaceId, conversationId, text);
    },
    [workspaceId, conversationId],
  );
  const messageId = editing?.messageId ?? null;
  const save = useCallback(
    (text: string) => {
      if (messageId !== null) onSaveEdit(messageId, text);
    },
    [messageId, onSaveEdit],
  );
  if (editing !== null)
    return (
      <Composer
        key={editing.messageId}
        label={t('composer.editLabel')}
        initialText={editing.text}
        onSend={save}
        onCancelEdit={props.onCancelEdit}
        focusOnMount
      />
    );
  return (
    <Composer
      key="new"
      label={props.label}
      initialText={drafts.get(workspaceId, conversationId)}
      onChange={saveDraft}
      onSend={props.onSend}
      onEditLast={props.onEditLast}
      disabled={props.disabled}
      focusOnMount={edited}
    />
  );
}
