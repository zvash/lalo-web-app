import type { QueryClient } from '@tanstack/react-query';
import { type ApiClient, type Message, queryKeys } from '@/shared/api';
import type { TimelineWindow } from '../model/timeline-window';
import { confirmSend } from '../model/pending';
import { fillThenInsert } from './live';

/**
 * A confirmed send (TRD 7.6, Q4): insert by seq. With other people's messages in between, fill the gap first; if the
 * fill fails or is too long, keep the reader's place and offer "Jump to latest" (Q5). F5 shares the fill (live.ts).
 */
export async function applySentMessage(
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  message: Message,
): Promise<void> {
  const key = queryKeys.timeline(workspaceId, conversationId);
  const current = client.getQueryData<TimelineWindow>(key);
  if (current === undefined) return; // evicted or removed: the next open loads it
  const { window, gap } = confirmSend(current, message);
  client.setQueryData(key, window); // read and write in one synchronous step (E1)
  if (gap !== null) await fillThenInsert(api, client, workspaceId, conversationId, gap, message);
}
