import {
  $getRoot,
  COMMAND_PRIORITY_HIGH,
  KEY_ARROW_UP_COMMAND,
  KEY_ENTER_COMMAND,
  KEY_ESCAPE_COMMAND,
  mergeRegister,
  type LexicalEditor,
} from 'lexical';
import { $closeFence, $currentCodeBlock, $openFence } from './code-block';

export interface ComposerKeyHandlers {
  /** False on touch devices: Enter is a new line and the button sends (TRD 8.5). */
  readonly enterSends: boolean;
  readonly submit: () => void;
  readonly onEditLast: () => boolean;
  readonly onCancelEdit: (() => void) | undefined;
}

/**
 * What the keys do in the composer. A handler that returns true stops the command; false lets Lexical go on.
 * While an IME composes (Japanese, Chinese, Korean, Persian on some phones), Enter and Esc belong to the IME.
 */
export function registerComposerKeys(editor: LexicalEditor, keys: ComposerKeyHandlers): () => void {
  const composing = (event: KeyboardEvent | null) =>
    event === null || event.isComposing || editor.isComposing();
  return mergeRegister(
    editor.registerCommand(
      KEY_ENTER_COMMAND,
      (event) => {
        if (event === null || composing(event)) return false;
        const always = event.ctrlKey || event.metaKey; // Ctrl/Cmd+Enter sends everywhere
        if (!always) {
          if ($closeFence() || $openFence()) {
            event.preventDefault();
            return true;
          }
          if (event.shiftKey || !keys.enterSends || $currentCodeBlock() !== null) return false;
        }
        event.preventDefault();
        keys.submit();
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    ),
    editor.registerCommand(
      KEY_ARROW_UP_COMMAND,
      (event) => {
        const plain = !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
        if (!plain || composing(event) || !$isEmpty() || !keys.onEditLast()) return false;
        event.preventDefault();
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    ),
    editor.registerCommand(
      KEY_ESCAPE_COMMAND,
      (event) => {
        if (composing(event)) return false;
        if (keys.onCancelEdit !== undefined) {
          event.preventDefault();
          keys.onCancelEdit();
        }
        return true; // Lexical's own handler would take the focus out of the text
      },
      COMMAND_PRIORITY_HIGH,
    ),
  );
}

function $isEmpty(): boolean {
  const root = $getRoot();
  return root.getChildrenSize() <= 1 && root.getTextContent() === '';
}
