import type { QueryClient } from '@tanstack/react-query';
import { invalidateGroupMembers, queryKeys, type Conversation, type ApiClient } from '@/shared/api';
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
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  seq: Seq | null,
): Promise<void> {
  invalidateGroupMembers(client, workspaceId, conversationId);
  try {
    await refreshConversation(api, client, workspaceId, conversationId);
    const detail = client.getQueryData<Conversation>(
      queryKeys.conversation(workspaceId, conversationId),
    );
    const target = seq ?? (detail === undefined ? null : toSeq(detail.lastSeq));
    if (target !== null) await catchUpTimeline(api, client, workspaceId, conversationId, target);
  } catch {
    // REST repairs it later (reconcile, polling, the next open). The global handlers saw any access loss.
  }
}
