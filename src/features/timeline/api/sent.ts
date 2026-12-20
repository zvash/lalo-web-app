// src/features/timeline/api/sent.ts
/**
 * A confirmed send (TRD 7.6, Q4): insert by seq. With other people's messages in between (no push in F4) fill the
 * gap first; if the fill fails or is too long, keep the reader's place and offer "Jump to latest" (Q5).
 */
export async function applySentMessage(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  message: Message,
): Promise<void> {
  const key = queryKeys.timeline(orgId, conversationId);
  const current = client.getQueryData<TimelineWindow>(key);
  if (current === undefined) return; // evicted or removed: the next open loads it
  const { window, gap } = confirmSend(current, message);
  client.setQueryData(key, window); // read and write in one synchronous step (E1)
  if (gap === null) return;
  let fill: GapFill;
  try {
    fill = await fillGap(
      (afterSeq, beforeSeq) =>
        fetchHistory(api, client, orgId, conversationId, { afterSeq, beforeSeq }),
      gap.afterSeq,
      gap.beforeSeq,
    );
  } catch {
    fill = { kind: 'tooLarge', afterSeq: gap.afterSeq }; // the send worked; only the fill failed
  }
  client.setQueryData<TimelineWindow>(key, (w) => w && applyGapFill(w, fill, message));
}

import type { QueryClient } from '@tanstack/react-query';
import { type LaloApiClient, type Message, queryKeys } from '@/shared/api';
import { type TimelineWindow, applyGapFill } from '../model/timeline-window';
import { confirmSend } from '../model/pending';
import { type GapFill, fillGap } from '../model/gap-fill';
import { fetchHistory } from './history-api';
