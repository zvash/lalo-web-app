// src/features/conversations/model/read-gate.ts
import type { Seq } from '@/shared/lib/seq';

export const READ_DEBOUNCE_MS = 1_000; // TRD 7.7

/**
 * TRD 7.7 / Q24: the position to send, or null.
 * - attentive: the page is visible and focused (E6);
 * - readableSeq: the newest confirmed message while it is on screen and the window touches the live end
 *   (ConversationTimeline), else null;
 * - knownReadSeq: the highest read position in the cache (list and detail).
 */
export function seqToMark(input: {
  readonly attentive: boolean;
  readonly readableSeq: Seq | null;
  readonly knownReadSeq: Seq;
}): Seq | null {
  if (!input.attentive || input.readableSeq === null) return null;
  return input.readableSeq > input.knownReadSeq ? input.readableSeq : null;
}
