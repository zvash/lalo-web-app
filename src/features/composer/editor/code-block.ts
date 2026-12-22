import { $createCodeNode, $isCodeNode, type CodeNode } from '@lexical/code-core';
import {
  $createParagraphNode,
  $createTextNode,
  $generateNodesFromRawText,
  $getSelection,
  $isElementNode,
  $isParagraphNode,
  $isRangeSelection,
  type ElementNode,
} from 'lexical';

/** The code block that holds the caret, or null. Code blocks are always children of the root. */
export function $currentCodeBlock(): CodeNode | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return null;
  const block = selection.anchor.getNode().getTopLevelElement();
  return $isCodeNode(block) ? block : null;
}

/** The toolbar's "Code block": the selected lines become one block, or a block becomes lines again. */
export function $toggleCodeBlock(): void {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return;
  const blocks = [...new Set(selection.getNodes().map((node) => node.getTopLevelElement()))].filter(
    (block): block is ElementNode => $isElementNode(block),
  );
  const first = blocks[0];
  if (first === undefined) return;
  const text = blocks.map((block) => block.getTextContent()).join('\n');
  if (blocks.every((block) => $isCodeNode(block))) {
    const lines = text.split('\n').map((line) => {
      const paragraph = $createParagraphNode();
      return line === '' ? paragraph : paragraph.append($createTextNode(line));
    });
    for (const line of lines) first.insertBefore(line);
    lines.at(-1)?.selectEnd();
  } else {
    const code = $createCodeNode();
    first.insertBefore(code);
    code.append(...$generateNodesFromRawText(text)).selectEnd();
  }
  for (const block of blocks) block.remove();
}

const OPENING_FENCE = /^```([\w+#.-]*)$/;

/** Enter on a line that is only "```" or "```sql": open a code block there. */
export function $openFence(): boolean {
  const selection = $getSelection();
  if (!$isRangeSelection(selection) || !selection.isCollapsed()) return false;
  const line = selection.anchor.getNode().getTopLevelElement();
  if (!$isParagraphNode(line)) return false;
  const match = OPENING_FENCE.exec(line.getTextContent());
  if (match === null) return false;
  const code = $createCodeNode(match[1] === '' ? undefined : match[1]);
  line.replace(code);
  code.select();
  return true;
}

/** Enter after a last line "```" inside a code block: close the block and go on below it. */
export function $closeFence(): boolean {
  const code = $currentCodeBlock();
  if (code === null) return false;
  const selection = $getSelection();
  if (!$isRangeSelection(selection) || !selection.isCollapsed()) return false;
  const { anchor } = selection;
  const node = anchor.getNode();
  if (node.is(code)) {
    if (anchor.offset !== code.getChildrenSize()) return false;
  } else if (!node.is(code.getLastDescendant()) || anchor.offset !== node.getTextContentSize()) {
    return false;
  }
  const text = code.getTextContent();
  const end = /(?:^|\n)```$/.exec(text);
  if (end === null) return false;
  const paragraph = $createParagraphNode();
  code.insertAfter(paragraph);
  code.clear().append(...$generateNodesFromRawText(text.slice(0, end.index)));
  paragraph.select();
  return true;
}
