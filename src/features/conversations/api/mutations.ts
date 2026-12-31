import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  type Conversation,
  unwrapModel,
  checkConversation,
  queryKeys,
  writePeople,
  mutationKeys,
  useApiClient,
  shouldRetryQuery,
  queryRetryDelay,
  shouldRetryIdempotentWrite,
  writeRetryDelay,
  isApiError,
  ErrorCodes,
} from '@/shared/api';
import { peopleOf, fetchConversations, updateConversationList } from './queries';
import { currentPage } from './departures';
import { writeConversation } from './cache';
import { type ConversationListState, appendPage } from '../model/conversation-list';
import { errorKey } from '@/shared/i18n';
import { notifications } from '@/shared/lib/notifications';
import type { Seq } from '@/shared/lib/seq';

/** "Show more" (Q16: a read that writes into the list entry). */
export function useLoadMoreConversations(workspaceId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.moreConversations(workspaceId),
    scope: { id: `conversations:${workspaceId}` },
    retry: shouldRetryQuery,
    retryDelay: queryRetryDelay,
    mutationFn: async () => {
      const key = queryKeys.conversations(workspaceId);
      const cursor = client.getQueryData<ConversationListState>(key)?.nextCursor ?? null;
      if (cursor === null) return;
      const page = await fetchConversations(api, workspaceId, cursor);
      writePeople(client, workspaceId, peopleOf(page.items));
      // A reconcile may have replaced the cursor meanwhile: then this page is stale.
      updateConversationList(client, workspaceId, (s) =>
        s.nextCursor === cursor ? appendPage(s, currentPage(client, workspaceId, page, s)) : s,
      );
    },
  });
}

/** CHT-01: get or create a DM. 200 and 201 both return the conversation (TRD 7.3: retry like a PATCH). */
export function useOpenDirectMutation(workspaceId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.openDirect(workspaceId),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    mutationFn: async (userId: string) =>
      checkConversation(
        await unwrapModel<Conversation>(
          api.POST('/v1/workspaces/{workspaceId}/conversations/direct', {
            params: { path: { workspaceId } },
            body: { userId },
          }),
        ),
      ),
    onSuccess: (conversation) => {
      writeConversation(client, workspaceId, conversation);
    },
    onError: (error) => {
      // 422 NOT_ACTIVE_MEMBERS and other errors: a notice (access loss is handled globally).
      if (accessLossCode(error)) return;
      notifications.notify({ kind: 'error', key: errorKey(error) });
    },
  });
}

function accessLossCode(error: unknown) {
  return (
    isApiError(error) &&
    (error.is(ErrorCodes.NOT_A_MEMBER) || error.is(ErrorCodes.ORGANIZATION_NOT_FOUND))
  );
}

export function useMarkReadMutation(workspaceId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.markRead(workspaceId, conversationId),
    scope: { id: `read:${conversationId}` },
    retry: shouldRetryIdempotentWrite, // TRD 7.3
    retryDelay: writeRetryDelay,
    mutationFn: async (lastReadSeq: Seq) =>
      checkConversation(
        await unwrapModel<Conversation>(
          api.PUT('/v1/workspaces/{workspaceId}/conversations/{id}/read', {
            params: { path: { workspaceId, id: conversationId } },
            body: { lastReadSeq },
          }),
        ),
      ),
    onSuccess: (conversation) => {
      writeConversation(client, workspaceId, conversation); // maximum merge: the badge goes down, never up
    },
  });
}
