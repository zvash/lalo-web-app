import { FocusManagerExtension, RovingTabIndexExtension } from '@lexical/a11y';
import { ClipboardImportExtension, DEFAULT_IMPORT_MIME_TYPE } from '@lexical/clipboard';
import { CodeExtension } from '@lexical/code-core';
import { ClearEditorExtension, KeyboardShortcutsExtension } from '@lexical/extension';
import { HistoryExtension } from '@lexical/history';
import { $createLinkNode, LinkExtension } from '@lexical/link';
import {
  BOLD_ITALIC_STAR,
  BOLD_STAR,
  CODE,
  INLINE_CODE,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  LINK,
  registerMarkdownShortcuts,
  STRIKETHROUGH,
  type TextMatchTransformer,
  type Transformer,
} from '@lexical/markdown';
import { RichTextExtension } from '@lexical/rich-text';
import {
  $createTextNode,
  $isRangeSelection,
  COMMAND_PRIORITY_HIGH,
  configExtension,
  CONTROL_OR_META,
  createCommand,
  defineExtension,
  FORMAT_TEXT_COMMAND,
  INSERT_LINE_BREAK_COMMAND,
  INSERT_PARAGRAPH_COMMAND,
  KEY_DOWN_COMMAND,
  mergeRegister,
  type KeyboardShortcut,
  type LexicalCommand,
  type LexicalEditor,
  type TextFormatType,
} from 'lexical';
import { toSafeHref } from '@/shared/content';
import { $currentCodeBlock } from './code-block';
import { $setMarkdown } from './message-nodes';

// Lexical reads each registered type before its handlers run. Start with only plain text
// so paste and drop never read HTML, private editor data or a URI list (TRD 10.6).
const plainClipboard: typeof ClipboardImportExtension = {
  ...ClipboardImportExtension,
  config: {
    priority: {},
    $importMimeType: { 'text/plain': DEFAULT_IMPORT_MIME_TYPE['text/plain'] },
  },
};

/** Ctrl/Cmd+K and the toolbar button open the link dialog (ui/LinkDialog.tsx listens). */
export const OPEN_LINK_DIALOG_COMMAND: LexicalCommand<undefined> = createCommand(
  'OPEN_LINK_DIALOG_COMMAND',
);

/** `[text](address)` typed by hand. Only addresses that the app opens become links; the rest stays text. */
const SAFE_LINK: TextMatchTransformer = {
  ...LINK,
  replace: (node, match) => {
    const href = toSafeHref(match[2] ?? match[3] ?? '');
    if (href === null) return;
    const link = $createLinkNode(href);
    link.append($createTextNode(match[1] ?? '').setFormat(node.getFormat()));
    node.replace(link);
    link.selectEnd();
  },
};

/**
 * The restricted list (TRD 8.5): what a person can type and nothing else. No headings, lists, quotes or images.
 * `__bold__` is missing on purpose: names such as `__init__` stay as typed (F7 Q8).
 */
export const MESSAGE_TRANSFORMERS: Transformer[] = [
  CODE,
  INLINE_CODE,
  BOLD_ITALIC_STAR,
  BOLD_STAR,
  ITALIC_STAR,
  ITALIC_UNDERSCORE,
  STRIKETHROUGH,
  SAFE_LINK,
];

const ALLOWED_FORMATS: ReadonlySet<TextFormatType> = new Set([
  'bold',
  'italic',
  'strikethrough',
  'code',
]);

/** Lalo's own rules on top of Lexical's rich text. */
const MessageRulesExtension = defineExtension({
  name: '@lalo/message-rules',
  dependencies: [RichTextExtension, CodeExtension, LinkExtension],
  register: (editor) =>
    mergeRegister(
      registerMarkdownShortcuts(editor, MESSAGE_TRANSFORMERS),
      // Lexical binds Ctrl/Cmd+U to underline, and the macOS menu has more. The wire format has only four formats, and
      // a code block has none.
      editor.registerCommand(
        FORMAT_TEXT_COMMAND,
        (format) => !ALLOWED_FORMATS.has(format) || $currentCodeBlock() !== null,
        COMMAND_PRIORITY_HIGH,
      ),
      // Every line is a paragraph, so every line gets its own direction (TRD 8.4). Code keeps line breaks.
      editor.registerCommand(
        INSERT_LINE_BREAK_COMMAND,
        () =>
          $currentCodeBlock() === null &&
          editor.dispatchCommand(INSERT_PARAGRAPH_COMMAND, undefined),
        COMMAND_PRIORITY_HIGH,
      ),
    ),
});

/** Lexical matches the key, also on a Persian or Russian keyboard layout; `run` does the work. */
const shortcut = (
  key: string,
  run: (editor: LexicalEditor) => boolean,
  shiftKey = false,
): KeyboardShortcut => ({
  key,
  modifiers: { ...CONTROL_OR_META, shiftKey },
  command: KEY_DOWN_COMMAND, // the type needs a command; $dispatch runs instead of it
  $dispatch: (_command, event, _next, editor) => {
    event.preventDefault(); // Ctrl+E and Ctrl+K belong to the address bar in some browsers
    return run(editor);
  },
});
const formatKey = (key: string, format: TextFormatType, shiftKey = false) =>
  shortcut(key, (editor) => editor.dispatchCommand(FORMAT_TEXT_COMMAND, format), shiftKey);

/**
 * One editor = one extension object. `initialMarkdown` is a draft or the message to edit; it is read once, when
 * the editor is created. Create the object once per mounted composer (useState), or the text is lost.
 */
export function createComposerExtension(initialMarkdown: string) {
  return defineExtension({
    name: '@lalo/composer',
    namespace: 'lalo-composer',
    theme: {
      paragraph: 'composer-line',
      code: 'composer-code-block',
      link: 'composer-link',
      text: {
        bold: 'composer-bold',
        italic: 'composer-italic',
        strikethrough: 'composer-strike',
        code: 'composer-code',
      },
    },
    onError: (error: Error) => {
      // Lexical errors are bugs. Report the error type only, never the text.
      console.error('Composer error', error.name);
    },
    $initialEditorState: () => {
      $setMarkdown(initialMarkdown);
    },
    dependencies: [
      MessageRulesExtension,
      HistoryExtension,
      ClearEditorExtension,
      RovingTabIndexExtension,
      FocusManagerExtension,
      configExtension(RichTextExtension, {
        // Leave inline code at the end of a line with the right arrow key or a click.
        escapeFormatTriggers: { code: { arrow: true, click: true, onlyAtBoundary: true } },
      }),
      configExtension(LinkExtension, {
        // An address pasted over selected text makes that text a link.
        // Let the plain-text importer replace selected code, even when the paste is a URL.
        validateUrl: (url) =>
          $currentCodeBlock() === null &&
          /^(?:https?|mailto):/i.test(url) &&
          toSafeHref(url) !== null,
      }),
      configExtension(plainClipboard, {
        $importMimeType: {
          'text/plain': [
            (text, selection, $next) => {
              if ($currentCodeBlock() === null || !$isRangeSelection(selection)) return $next();
              selection.insertRawText(text); // in a code block a new line is a line break, not a new block
              return true;
            },
          ],
        },
      }),
      configExtension(KeyboardShortcutsExtension, {
        // Ctrl/Cmd+B and +I are Lexical's own.
        shortcuts: {
          code: formatKey('e', 'code'),
          strikethrough: formatKey('x', 'strikethrough', true),
          link: shortcut('k', (editor) =>
            editor.dispatchCommand(OPEN_LINK_DIALOG_COMMAND, undefined),
          ),
        },
      }),
    ],
  });
}
