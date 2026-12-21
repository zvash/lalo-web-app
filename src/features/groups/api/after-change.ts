import type { QueryClient } from '@tanstack/react-query';
import { queryKeys, type Conversation, type LaloApiClient } from '@/shared/api';
import { toSeq, type Seq } from '@/shared/lib/seq';
import { refreshConversation } from '@/features/conversations';
import { catchUpTimeline } from '@/features/timeline';

/**
 * After MY group change succeeded (add, remove): the answer has no summary (remove: 204; add: counts only), so
 * read the summary over REST (member count, my read position, the preview), mark the member list stale (it reloads
 * if the details are open), and bring an open timeline up to the change's SYSTEM message. Never throws: the change
 * itself succeeded, and the cache hooks already handled a failed read (TRD 7.9).
 */
export async function afterGroupChange(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  seq: Seq | null,
): Promise<void> {
  void client.invalidateQueries(
    { queryKey: queryKeys.groupMembers(orgId, conversationId), exact: true },
    { cancelRefetch: false },
  );
  try {
    await refreshConversation(api, client, orgId, conversationId);
    const detail = client.getQueryData<Conversation>(queryKeys.conversation(orgId, conversationId));
    const target = seq ?? (detail === undefined ? null : toSeq(detail.lastSeq));
    if (target !== null) await catchUpTimeline(api, client, orgId, conversationId, target);
  } catch {
    // REST repairs it later (reconcile, polling, the next open). The global handlers saw any access loss.
  }
}
