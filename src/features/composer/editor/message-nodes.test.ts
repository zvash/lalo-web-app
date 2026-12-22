import { buildEditorFromExtensions } from '@lexical/extension';
import { $isCodeNode } from '@lexical/code-core';
import { $getRoot, $getSelection, $isRangeSelection, type LexicalEditor } from 'lexical';
import { describe, expect, it } from 'vitest';
import { docText, parseMessage, renderMessageMarkdown } from '@/shared/content';
import { CORPUS } from '@/shared/content/corpus.test-data';
import { $closeFence, $openFence, $toggleCodeBlock } from './code-block';
import { createComposerExtension } from './composer-extension';
import { $getMarkdown, $readMessage, $setMarkdown } from './message-nodes';

/** The real editor of the app without a page: Lexical needs no DOM to load and to read text. */
const editorWith = (markdown: string): LexicalEditor =>
  buildEditorFromExtensions(createComposerExtension(markdown));
const markdownOf = (editor: LexicalEditor) => editor.read($getMarkdown);
const change = (editor: LexicalEditor, run: () => void) => {
  editor.update(run, { discrete: true }); // discrete: apply now, not in a microtask
};
const renderedLines = (markdown: string) => {
  const container = document.createElement('div');
  container.innerHTML = renderMessageMarkdown(markdown);
  return [...container.children]
    .flatMap((block) => block.textContent.replace(/\n$/, '').split('\n'))
    .filter((line) => line.trim() !== '');
};

describe('F7: editor → Markdown → message', () => {
  it.each(CORPUS)('CHT-04: %j survives the editor', (markdown) => {
    const editor = editorWith(markdown);
    expect(editor.read($readMessage)).toEqual(parseMessage(markdown));
    const sent = markdownOf(editor);
    expect(parseMessage(sent)).toEqual(parseMessage(markdown));
    if (!markdown.includes('%D8'))
      expect(renderedLines(sent)).toEqual(
        docText(parseMessage(markdown))
          .split('\n')
          .filter((line) => line.trim() !== ''),
      );
  });

  it('an empty message is one empty line', () => {
    const editor = editorWith('');
    expect(editor.read(() => $getRoot().getChildrenSize())).toBe(1);
    expect(markdownOf(editor)).toBe('');
  });

  it('CHT-14: loading and reading back an unchanged message gives the same Markdown again', () => {
    for (const markdown of CORPUS) {
      const once = markdownOf(editorWith(markdown));
      expect(markdownOf(editorWith(once))).toBe(once);
    }
  });
});

describe('F7: code blocks', () => {
  const caretAtEnd = (editor: LexicalEditor) => {
    change(editor, () => {
      $getRoot().selectEnd();
    });
  };

  it('opens on "```sql" and closes on "```"', () => {
    const editor = editorWith('Query:\n\\`\\`\\`sql');
    caretAtEnd(editor);
    change(editor, () => {
      expect($openFence()).toBe(true);
      const selection = $getSelection();
      if ($isRangeSelection(selection)) selection.insertRawText('SELECT 1;\n```');
    });
    expect(markdownOf(editor)).toBe('Query:\n````sql\nSELECT 1;\n```\n````');
    change(editor, () => {
      expect($closeFence()).toBe(true);
    });
    expect(markdownOf(editor)).toBe('Query:\n```sql\nSELECT 1;\n```\n');
  });

  it('does nothing on other lines', () => {
    const editor = editorWith('text');
    caretAtEnd(editor);
    change(editor, () => {
      expect([$openFence(), $closeFence()]).toEqual([false, false]);
    });
    expect(markdownOf(editor)).toBe('text');
  });

  it('the toolbar turns the selected lines into one block and back; formats do not survive code', () => {
    const editor = editorWith('**a**\n\nb');
    change(editor, () => {
      $getRoot().select(0, 3);
      $toggleCodeBlock();
      expect($getRoot().getChildren().every($isCodeNode)).toBe(true);
    });
    expect(markdownOf(editor)).toBe('```\na\n\nb\n```');
    change(editor, $toggleCodeBlock);
    expect(markdownOf(editor)).toBe('a\n\nb');
  });
});

it('CHT-14: $setMarkdown replaces the content', () => {
  const editor = editorWith('old');
  change(editor, () => {
    $setMarkdown('_new_');
  });
  expect(markdownOf(editor)).toBe('_new_');
});

it.each(['tel:123', 'sms:123', '/relative', 'example.org'])(
  'TRD 10.6: an inert destination %s stays inert during editing',
  (address) => {
    const editor = editorWith(`[label](${address})`);
    expect(editor.read($readMessage)).toEqual(parseMessage('label'));
    expect(markdownOf(editor)).toBe('label');
  },
);

it('CHT-04: Enter earlier in code or over a selection leaves a final literal fence alone', () => {
  const source = '````\nfirst\n```\n````';
  const editor = editorWith(source);
  change(editor, () => {
    const code = $getRoot().getFirstChildOrThrow();
    code.selectStart();
    expect($closeFence()).toBe(false);
    if (!$isCodeNode(code)) throw new Error('Expected code');
    code.select(0, code.getChildrenSize());
    expect($closeFence()).toBe(false);
  });
  expect(markdownOf(editor)).toBe(source);
});
