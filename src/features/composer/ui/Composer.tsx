import { AutoFocusExtension } from '@lexical/extension';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { LexicalExtensionComposer } from '@lexical/react/LexicalExtensionComposer';
import {
  $onUpdate,
  CLEAR_EDITOR_COMMAND,
  CLEAR_HISTORY_COMMAND,
  configExtension,
  defineExtension,
  type LexicalEditor,
} from 'lexical';
import { useCallback, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { docText, parseMessage, writeMessage } from '@/shared/content';
import {
  COUNTER_THRESHOLD,
  MAX_MESSAGE_CODE_POINTS,
  prepareMessageText,
} from '@/shared/lib/message-text';
import { useCoarsePointer } from '@/shared/ui';
import { registerComposerKeys } from '../editor/composer-keys';
import { createComposerExtension } from '../editor/composer-extension';
import { $readMessage } from '../editor/message-nodes';
import { ComposerToolbar } from './ComposerToolbar';
import { LinkDialog } from './LinkDialog';

export interface ComposerProps {
  /** Accessible name, for example "Message to Ines". */
  readonly label: string;
  /** Gets the Markdown to send, or the new text of an edited message. */
  readonly onSend: (text: string) => void;
  readonly disabled?: boolean;
  /** Markdown to start with (a draft, or the message to edit). Read once: use a new `key` to start over. */
  readonly initialText?: string;
  /** Every change of the text, as Markdown (drafts). */
  readonly onChange?: (text: string) => void;
  /** ↑ in an empty composer. Returns false when there is nothing to edit. */
  readonly onEditLast?: () => boolean;
  /** Set while a message is edited: shows the banner, "Save", and Esc calls it. */
  readonly onCancelEdit?: () => void;
  readonly focusOnMount?: boolean;
}

/**
 * The message composer (TRD 8.5, FE-ADR-006): rich text in the editor, Markdown out. New messages and edits use the
 * same component (F7 Q2). The editor belongs to one mounted component: another conversation, or an edit, mounts a new
 * one with its own `initialText`.
 */
export function Composer({ initialText = '', focusOnMount = false, ...props }: ComposerProps) {
  // One extension object per mounted composer. A new object would build a new editor and lose the text.
  const [extension] = useState(() =>
    defineExtension({
      name: '@comms/composer-root',
      dependencies: [
        createComposerExtension(initialText),
        configExtension(AutoFocusExtension, { disabled: !focusOnMount }),
      ],
    }),
  );
  return (
    <LexicalExtensionComposer extension={extension} contentEditable={null}>
      <ComposerBody {...props} initialText={initialText} />
    </LexicalExtensionComposer>
  );
}

const noop = () => undefined;
const nothingToEdit = () => false;

function ComposerBody({
  label,
  onSend,
  disabled = false,
  initialText,
  onChange = noop,
  onEditLast = nothingToEdit,
  onCancelEdit,
}: Omit<ComposerProps, 'initialText' | 'focusOnMount'> & { readonly initialText: string }) {
  const { t } = useTranslation();
  const [editor] = useLexicalComposerContext();
  const touch = useCoarsePointer();
  const hintId = useId();
  const editing = onCancelEdit !== undefined;
  // An edit is saved only when it changes something. Compare what the writer makes of both texts.
  const [unchanged] = useState(() => (editing ? writeMessage(parseMessage(initialText)) : null));
  const { canSend, codePoints } = useMessageStatus(editor, initialText, unchanged, onChange);
  const tooLong = codePoints > MAX_MESSAGE_CODE_POINTS;
  const nearLimit = codePoints >= COUNTER_THRESHOLD;

  const submit = useCallback(() => {
    if (disabled || editor.isComposing()) return;
    const { markdown, prepared } = editor.getEditorState().read($readSubmission);
    if (markdown === unchanged) {
      onCancelEdit?.(); // Enter without a change: close, send nothing
      return;
    }
    if (!prepared.canSend) return;
    onSend(prepared.text);
    if (!editing) clear(editor);
  }, [disabled, editor, editing, unchanged, onSend, onCancelEdit]);

  useEffect(() => {
    editor.setEditable(!disabled);
  }, [editor, disabled]);
  useEffect(
    () => registerComposerKeys(editor, { enterSends: !touch, submit, onEditLast, onCancelEdit }),
    [editor, touch, submit, onEditLast, onCancelEdit],
  );

  return (
    <div className="rounded-xl border border-line bg-surface p-2 shadow-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-focus">
      {editing && (
        <p className="mb-1 flex items-center justify-between gap-3 border-b border-line px-2 pb-2 text-sm text-ink-muted">
          <span>{t('composer.editing')}</span>
          <button type="button" onClick={onCancelEdit} className="font-semibold underline">
            {t('composer.cancelEdit')}
          </button>
        </p>
      )}
      <div className="relative">
        <ContentEditable
          className="composer-text max-h-48 min-h-10 overflow-y-auto px-2 py-2 text-base leading-6 text-ink outline-none"
          aria-label={label}
          aria-describedby={hintId}
          aria-multiline={true}
          aria-placeholder={t('composer.placeholder')}
          placeholder={
            <div className="pointer-events-none absolute start-2 top-2 leading-6 text-ink-muted select-none">
              {t('composer.placeholder')}
            </div>
          }
        />
      </div>
      <p id={hintId} className="sr-only">
        {editing
          ? t(touch ? 'composer.touchEditHint' : 'composer.editHint')
          : t(touch ? 'composer.touchHint' : 'composer.hint')}
      </p>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {!disabled && <ComposerToolbar />}
        <div className="ms-auto flex items-center gap-2">
          {nearLimit && (
            <span className={`text-sm ${tooLong ? 'font-semibold text-danger' : 'text-ink-muted'}`}>
              {t('composer.counter', {
                used: formatNumber(codePoints),
                max: formatNumber(MAX_MESSAGE_CODE_POINTS),
              })}
            </span>
          )}
          <button
            type="button"
            onMouseDown={(event) => {
              event.preventDefault(); // keep the focus, and the phone keyboard, in the text
            }}
            onClick={submit}
            disabled={!canSend || disabled}
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-accent px-3 text-sm font-semibold text-on-accent hover:bg-accent-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted"
          >
            {!editing && <SendIcon />}
            {t(editing ? 'composer.save' : 'composer.send')}
          </button>
        </div>
      </div>
      {/* The region exists before its text, so a screen reader announces each new sentence once. */}
      <p role="status" className={tooLong ? 'px-2 pt-1 text-sm text-danger' : 'sr-only'}>
        {tooLong ? t('composer.tooLong') : nearLimit ? t('composer.nearLimit') : ''}
      </p>
      <LinkDialog />
    </div>
  );
}

const numbers = new Intl.NumberFormat('en');
const formatNumber = (value: number) => numbers.format(value);

/** Empty the editor after a send. Undo must not bring the sent text back. */
function clear(editor: LexicalEditor): void {
  editor.update(() => {
    editor.dispatchCommand(CLEAR_EDITOR_COMMAND, undefined);
    $onUpdate(() => {
      editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
    });
  });
}

function $readSubmission() {
  const doc = $readMessage();
  const markdown = writeMessage(doc);
  return { markdown, prepared: prepareMessageText(markdown, docText(doc)) };
}

interface MessageStatus {
  readonly canSend: boolean;
  /** The length as the server counts it, from the counter threshold on; 0 below it, so typing re-renders nothing. */
  readonly codePoints: number;
}

function useMessageStatus(
  editor: LexicalEditor,
  initialText: string,
  unchanged: string | null,
  onChange: (text: string) => void,
): MessageStatus {
  const statusOf = useCallback(
    ({
      markdown,
      prepared: { canSend, codePoints },
    }: ReturnType<typeof $readSubmission>): MessageStatus => {
      return {
        canSend: canSend && markdown !== unchanged,
        codePoints: codePoints >= COUNTER_THRESHOLD ? codePoints : 0,
      };
    },
    [unchanged],
  );
  // Lexical may not have committed its initial state on the first render.
  const [status, setStatus] = useState(() => {
    const markdown = unchanged ?? initialText;
    return statusOf({
      markdown,
      prepared: prepareMessageText(markdown, docText(parseMessage(initialText))),
    });
  });
  useEffect(
    () =>
      editor.registerUpdateListener(({ editorState, dirtyElements, dirtyLeaves }) => {
        if (dirtyElements.size === 0 && dirtyLeaves.size === 0) return; // only the caret moved
        const submission = editorState.read($readSubmission);
        const next = statusOf(submission);
        setStatus((previous) =>
          previous.canSend === next.canSend && previous.codePoints === next.codePoints
            ? previous
            : next,
        );
        onChange(submission.markdown);
      }),
    [editor, statusOf, onChange],
  );
  return status;
}

function SendIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-current">
      <path d="M3 10 17 3l-4 7 4 7z" />
    </svg>
  );
}
