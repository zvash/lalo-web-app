import { $createLinkNode, $isLinkNode, $toggleLink, type LinkNode } from '@lexical/link';
import {
  $createTextNode,
  $findMatchingParent,
  $getSelection,
  $isRangeSelection,
  $setSelection,
  type BaseSelection,
} from 'lexical';

/** What the link dialog starts with. `selection` is the caret or range to change when the dialog saves. */
export interface LinkTarget {
  readonly text: string;
  readonly href: string;
  readonly selection: BaseSelection;
}

function $currentLink(): LinkNode | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return null;
  return $findMatchingParent(selection.anchor.getNode(), $isLinkNode);
}

export function $readLinkTarget(): LinkTarget | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return null;
  const link = $currentLink();
  return {
    text: link?.getTextContent() ?? selection.getTextContent().replaceAll('\n', ' '),
    href: link?.getURL() ?? '',
    selection: selection.clone(),
  };
}

/** Save the dialog: change the link at the caret, wrap the selected text, or insert a new link. */
export function $applyLink(target: LinkTarget, text: string, href: string): void {
  $setSelection(target.selection.clone());
  const label = text.trim() === '' ? href : text;
  const link = $currentLink();
  if (link !== null) {
    link.setURL(href);
    if (link.getTextContent() !== label) link.clear().append($createTextNode(label));
    link.selectEnd();
    return;
  }
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return;
  if (!selection.isCollapsed() && label === target.text) {
    $toggleLink(href); // keeps the formatting of the selected text
    return;
  }
  const created = $createLinkNode(href).append($createTextNode(label).setFormat(selection.format));
  selection.insertNodes([created]);
  created.selectEnd();
}

export function $removeLink(target: LinkTarget): void {
  $setSelection(target.selection.clone());
  const link = $currentLink();
  if (link === null) return;
  for (const child of link.getChildren()) link.insertBefore(child);
  link.remove();
}
