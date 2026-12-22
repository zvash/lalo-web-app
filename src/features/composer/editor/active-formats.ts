import { $isLinkNode } from '@lexical/link';
import { $findMatchingParent, $getSelection, $isRangeSelection } from 'lexical';
import { $currentCodeBlock } from './code-block';

/** What applies at the caret, as bit flags: one number, so React sees "nothing changed" with `===`. */
export const Active = {
  bold: 1,
  italic: 2,
  strikethrough: 4,
  code: 8,
  codeBlock: 16,
  link: 32,
} as const;

export function $activeFormats(): number {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return 0;
  if ($currentCodeBlock() !== null) return Active.codeBlock;
  let active = 0;
  for (const format of ['bold', 'italic', 'strikethrough', 'code'] as const)
    if (selection.hasFormat(format)) active |= Active[format];
  if ($findMatchingParent(selection.anchor.getNode(), $isLinkNode)) active |= Active.link;
  return active;
}
