import { ClearEditorExtension } from '@lexical/extension';
import { HistoryExtension } from '@lexical/history';
import { PlainTextExtension } from '@lexical/plain-text';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { LexicalExtensionComposer } from '@lexical/react/LexicalExtensionComposer';
import {
  $getRoot,
  CLEAR_EDITOR_COMMAND,
  COMMAND_PRIORITY_HIGH,
  defineExtension,
  KEY_ENTER_COMMAND,
  type LexicalEditor,
} from 'lexical';
import { useCallback, useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { prepareMessageText } from '../model/message-text';

/**
 * Message composer (TRD section 8.5, FE-ADR-006).
 *
 * Level 1 (this file): plain text, Enter sends, Shift+Enter adds a new line, IME-safe.
 * Lexical gives each top-level paragraph dir="auto", so a Persian paragraph and an English
 * paragraph each get the right direction. Rich formatting (bold, code, links) comes in a
 * later milestone and still sends Markdown text.
 *
 * Lexical 0.54 builds editors from "extensions". The extension object must be stable (module
 * scope), or the editor is re-created on every render and the text is lost.
 */
const composerExtension = defineExtension({
  name: '@lalo/composer',
  namespace: 'lalo-composer',
  theme: { paragraph: 'composer-paragraph' },
  onError: (error: Error) => {
    // Lexical errors are bugs. Report the error type only, never the text.
    console.error('Composer error', error.name);
  },
  dependencies: [PlainTextExtension, HistoryExtension, ClearEditorExtension],
});

export interface ComposerProps {
  /** Accessible name, for example "Message to Ines". */
  readonly label: string;
  readonly onSend: (text: string) => void;
  readonly disabled?: boolean;
}

export function Composer({ label, onSend, disabled = false }: ComposerProps) {
  const { t } = useTranslation();
  const hintId = useId();

  return (
    <LexicalExtensionComposer extension={composerExtension} contentEditable={null}>
      <div className="flex items-end gap-2 rounded-xl border border-line bg-surface p-2 shadow-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-focus">
        <div className="relative min-w-0 flex-1">
          <ContentEditable
            className="max-h-48 min-h-10 overflow-y-auto px-2 py-2 text-base leading-6 text-ink outline-none"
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
        <SendButton onSend={onSend} />
        <EnterToSendPlugin onSend={onSend} />
        <EditablePlugin editable={!disabled} />
      </div>
      <p id={hintId} className="sr-only">
        {t('composer.hint')}
      </p>
    </LexicalExtensionComposer>
  );
}

/** Read the text, send it if it can be sent, and clear the editor. */
function submit(editor: LexicalEditor, onSend: (text: string) => void): boolean {
  const raw = editor.getEditorState().read(() => $getRoot().getTextContent());
  const prepared = prepareMessageText(raw);
  if (!prepared.canSend) return false;
  onSend(prepared.text);
  editor.dispatchCommand(CLEAR_EDITOR_COMMAND, undefined);
  return true;
}

function EnterToSendPlugin({ onSend }: { onSend: (text: string) => void }) {
  const [editor] = useLexicalComposerContext();
  useEffect(
    () =>
      editor.registerCommand(
        KEY_ENTER_COMMAND,
        (event) => {
          // Shift+Enter: let the plain-text extension insert a line break.
          // isComposing: the user confirms an IME candidate (for example in Japanese).
          if (event === null || event.shiftKey || event.isComposing) return false;
          event.preventDefault();
          submit(editor, onSend);
          return true;
        },
        COMMAND_PRIORITY_HIGH,
      ),
    [editor, onSend],
  );
  return null;
}

/** Keep the editor's editable state in sync with the `disabled` prop. */
function EditablePlugin({ editable }: { editable: boolean }) {
  const [editor] = useLexicalComposerContext();
  useEffect(() => {
    editor.setEditable(editable);
  }, [editor, editable]);
  return null;
}

function SendButton({ onSend }: { onSend: (text: string) => void }) {
  const [editor] = useLexicalComposerContext();
  const { t } = useTranslation();
  const [canSend, setCanSend] = useState(false);

  useEffect(
    () =>
      editor.registerUpdateListener(({ editorState }) => {
        const raw = editorState.read(() => $getRoot().getTextContent());
        setCanSend(prepareMessageText(raw).canSend);
      }),
    [editor],
  );

  const handleClick = useCallback(() => {
    submit(editor, onSend);
    editor.focus();
  }, [editor, onSend]);

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={!canSend}
      className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-accent px-3 text-sm font-semibold text-on-accent hover:bg-accent-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-ink-muted"
    >
      {/* The arrow points in the reading direction, so it flips in RTL. */}
      <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-current rtl:-scale-x-100">
        <path d="M3 10 17 3l-4 7 4 7z" />
      </svg>
      {t('composer.send')}
    </button>
  );
}
