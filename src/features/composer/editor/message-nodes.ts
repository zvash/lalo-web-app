import { $createCodeNode, $isCodeNode } from '@lexical/code-core';
import { $createLinkNode, $isLinkNode } from '@lexical/link';
import {
  $createParagraphNode,
  $createTabNode,
  $createTextNode,
  $generateNodesFromRawText,
  $getRoot,
  $isElementNode,
  $isLineBreakNode,
  $isTextNode,
  type ElementNode,
  type LexicalNode,
} from 'lexical';
import { type MessageDoc, type MessageRun, parseMessage, writeMessage } from '@/shared/content';

/**
 * Lexical nodes ↔ MessageDoc (F7 Q1). One paragraph node is one line, so Lexical gives every line its own dir="auto"
 * (TRD 8.4). The `$` prefix is Lexical's convention: call these only inside `editor.update()` or `editor.read()`.
 */
export function $readMessage(): MessageDoc {
  return $getRoot()
    .getChildren()
    .flatMap((block): MessageDoc => {
      if ($isCodeNode(block))
        return [{ kind: 'code', info: block.getLanguage() ?? '', text: block.getTextContent() }];
      return $isElementNode(block) ? $lines(block).map((runs) => ({ kind: 'line', runs })) : [];
    });
}

function $lines(block: ElementNode): MessageRun[][] {
  const lines: MessageRun[][] = [[]];
  const visit = (nodes: readonly LexicalNode[], href: string | null) => {
    for (const node of nodes) {
      if ($isLineBreakNode(node)) lines.push([]);
      else if ($isTextNode(node))
        lines.at(-1)?.push({
          text: node.getTextContent(),
          bold: node.hasFormat('bold'),
          italic: node.hasFormat('italic'),
          strike: node.hasFormat('strikethrough'),
          code: node.hasFormat('code'),
          href,
        });
      else if ($isLinkNode(node)) visit(node.getChildren(), node.getURL());
      else if ($isElementNode(node)) visit(node.getChildren(), href);
    }
  };
  visit(block.getChildren(), null);
  return lines;
}

/** Replace the content of the editor. An empty message is one empty paragraph: the caret needs a place. */
export function $setMessage(doc: MessageDoc): void {
  const root = $getRoot();
  root.clear();
  for (const block of doc) {
    if (block.kind === 'code') {
      const code = $createCodeNode(block.info === '' ? undefined : block.info);
      root.append(code.append(...$generateNodesFromRawText(block.text)));
    } else root.append($createParagraphNode().append(...$inline(block.runs)));
  }
  if (root.isEmpty()) root.append($createParagraphNode());
}

function $inline(runs: readonly MessageRun[]): LexicalNode[] {
  const nodes: LexicalNode[] = [];
  for (const run of runs) {
    const text = $textNodes(run);
    const last = nodes.at(-1);
    if (run.href === null) nodes.push(...text);
    else if ($isLinkNode(last) && last.getURL() === run.href) last.append(...text);
    else nodes.push($createLinkNode(run.href).append(...text));
  }
  return nodes;
}

function $textNodes(run: MessageRun): LexicalNode[] {
  return run.text
    .split(/(\t)/)
    .filter((part) => part !== '')
    .map((part) => {
      const node = part === '\t' ? $createTabNode() : $createTextNode(part);
      if (run.bold) node.toggleFormat('bold');
      if (run.italic) node.toggleFormat('italic');
      if (run.strike) node.toggleFormat('strikethrough');
      if (run.code) node.toggleFormat('code');
      return node;
    });
}

/** The Markdown to send. */
export const $getMarkdown = (): string => writeMessage($readMessage());
/** Load Markdown: a draft, or a message to edit. */
export const $setMarkdown = (markdown: string): void => {
  $setMessage(parseMessage(markdown));
};
