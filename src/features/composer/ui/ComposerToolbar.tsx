import { formatKeyboardShortcut } from '@lexical/extension';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalFocusManagerRef } from '@lexical/react/useLexicalFocusManagerRef';
import { useLexicalRovingTabIndexRef } from '@lexical/react/useLexicalRovingTabIndexRef';
import { CONTROL_OR_META, FORMAT_TEXT_COMMAND, type LexicalEditor } from 'lexical';
import { useCallback, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { $activeFormats, Active } from '../editor/active-formats';
import { $toggleCodeBlock } from '../editor/code-block';
import { OPEN_LINK_DIALOG_COMMAND } from '../editor/composer-extension';

type Tool = keyof typeof Active;

interface ToolSpec {
  readonly tool: Tool;
  readonly icon: ReactNode;
  readonly shortcut: readonly string[] | null;
  readonly run: (editor: LexicalEditor) => void;
}

const shortcut = (key: string, shiftKey = false) =>
  formatKeyboardShortcut({ key, modifiers: { ...CONTROL_OR_META, shiftKey } });

const format = (tool: 'bold' | 'italic' | 'strikethrough' | 'code') => (editor: LexicalEditor) => {
  editor.dispatchCommand(FORMAT_TEXT_COMMAND, tool);
};

const TOOLS: readonly ToolSpec[] = [
  { tool: 'bold', icon: <b>B</b>, shortcut: shortcut('b'), run: format('bold') },
  { tool: 'italic', icon: <i>I</i>, shortcut: shortcut('i'), run: format('italic') },
  {
    tool: 'strikethrough',
    icon: <s>S</s>,
    shortcut: shortcut('x', true),
    run: format('strikethrough'),
  },
  {
    tool: 'code',
    icon: <span className="font-mono text-xs">{'</>'}</span>,
    shortcut: shortcut('e'),
    run: format('code'),
  },
  {
    tool: 'codeBlock',
    icon: <span className="font-mono text-xs">{'{ }'}</span>,
    shortcut: null,
    run: (editor) => {
      editor.update($toggleCodeBlock);
    },
  },
  {
    tool: 'link',
    icon: <LinkIcon />,
    shortcut: shortcut('k'),
    run: (editor) => {
      editor.dispatchCommand(OPEN_LINK_DIALOG_COMMAND, undefined);
    },
  },
];

/**
 * The formatting toolbar (APG toolbar pattern): one Tab stop, ←/→ move between the buttons, Esc goes back to the text,
 * Alt+F10 in the text comes here. Every toggle says whether it is on with aria-pressed.
 */
export function ComposerToolbar() {
  const [editor] = useLexicalComposerContext();
  const { t } = useTranslation();
  const active = useActiveFormats(editor);
  const roving = useLexicalRovingTabIndexRef();
  const focusManager = useLexicalFocusManagerRef();
  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      roving(node);
      focusManager(node);
    },
    [roving, focusManager],
  );
  const inCodeBlock = (active & Active.codeBlock) !== 0;
  return (
    <div ref={ref} role="toolbar" aria-label={t('composer.toolbar')} className="flex gap-0.5">
      {TOOLS.map(({ tool, icon, shortcut: keys, run }) => {
        const name = t(`composer.tools.${tool}`);
        return (
          <button
            key={tool}
            type="button"
            aria-label={name}
            title={keys === null ? name : `${name} (${keys.join('+')})`}
            // The link button opens a dialog. It is not a toggle, so it has no pressed state.
            {...(tool === 'link'
              ? { 'aria-haspopup': 'dialog' as const }
              : { 'aria-pressed': (active & Active[tool]) !== 0 })}
            aria-disabled={inCodeBlock && tool !== 'codeBlock'}
            onMouseDown={(event) => {
              event.preventDefault(); // keep the focus and the selection in the text
            }}
            onClick={() => {
              run(editor);
            }}
            className="inline-flex size-8 items-center justify-center rounded-md text-sm text-ink-muted hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none aria-disabled:opacity-50 aria-pressed:bg-accent-soft aria-pressed:text-on-accent-soft"
          >
            <span aria-hidden="true">{icon}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Re-renders the toolbar only when a button changes: the snapshot is one number. */
function useActiveFormats(editor: LexicalEditor): number {
  const subscribe = useCallback(
    (onChange: () => void) => editor.registerUpdateListener(onChange),
    [editor],
  );
  return useSyncExternalStore(subscribe, () => editor.getEditorState().read($activeFormats));
}

function LinkIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-1 1" />
      <path d="M11.5 8.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l1-1" />
    </svg>
  );
}
