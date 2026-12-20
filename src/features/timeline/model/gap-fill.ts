// src/features/timeline/model/gap-fill.ts
import type { Message, MessagePage, Person } from '@/shared/api';
import type { Seq } from '@/shared/lib/seq';

export const MAX_GAP_PAGES = 5; // TRD 7.6

/** GET …/messages?afterSeq=<afterSeq>&beforeSeq=<beforeSeq> (exclusive bounds, oldest first). */
export type FetchRange = (afterSeq: Seq, beforeSeq: Seq) => Promise<MessagePage>;

export type GapFill =
  | {
      readonly kind: 'filled';
      readonly afterSeq: Seq;
      readonly messages: readonly Message[];
      readonly people: readonly Person[];
    }
  | { readonly kind: 'tooLarge'; readonly afterSeq: Seq };

/** CHT-09, backend TRD 8.4: page forward through (afterSeq, beforeSeq); give up after 5 pages (Q5). */
export async function fillGap(
  fetchRange: FetchRange,
  afterSeq: Seq,
  beforeSeq: Seq,
  maxPages: number = MAX_GAP_PAGES,
): Promise<GapFill> {
  const messages: Message[] = [];
  const people: Person[] = [];
  let cursor = afterSeq;
  for (let pages = 0; pages < maxPages; pages++) {
    const page = await fetchRange(cursor, beforeSeq);
    messages.push(...page.items);
    people.push(...page.people);
    const last = page.items.at(-1);
    if (!page.hasMore || last === undefined) return { kind: 'filled', afterSeq, messages, people };
    cursor = last.seq; // advance afterSeq, keep beforeSeq fixed
  }
  return { kind: 'tooLarge', afterSeq };
}
