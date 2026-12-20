// src/features/conversations/api/mutations.ts
/** "Show more" (Q16: a read that writes into the list entry). */
export function useLoadMoreConversations(orgId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.moreConversations(orgId),
    scope: { id: `conversations:${orgId}` },
    retry: shouldRetryQuery,
    retryDelay: queryRetryDelay,
    mutationFn: async () => {
      const key = queryKeys.conversations(orgId);
      const cursor = client.getQueryData<ConversationListState>(key)?.nextCursor ?? null;
      if (cursor === null) return;
      const page = await fetchConversations(api, orgId, cursor);
      writePeople(client, orgId, peopleOf(page.items));
      // A reconcile may have replaced the cursor meanwhile: then this page is stale.
      client.setQueryData<ConversationListState>(key, (s) =>
        s?.nextCursor === cursor ? appendPage(s, page) : s,
      );
    },
  });
}

/** CHT-01: get or create a DM. 200 and 201 both return the conversation (TRD 7.3: retry like a PATCH). */
export function useOpenDirectMutation(orgId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.openDirect(orgId),
    retry: shouldRetryIdempotentWrite,
    retryDelay: writeRetryDelay,
    mutationFn: async (userId: string) =>
      checkConversation(
        await unwrapModel<Conversation>(
          api.POST('/v1/orgs/{orgId}/conversations/direct', {
            params: { path: { orgId } },
            body: { userId },
          }),
        ),
      ),
    onSuccess: (conversation) => {
      writeConversation(client, orgId, conversation);
    },
    onError: (error) => {
      // 422 NOT_ACTIVE_MEMBERS and other errors: a notice (access loss is handled globally).
      if (accessLossCode(error)) return;
      notifications.notify({ kind: 'error', key: errorKey(error) });
    },
  });
}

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
import { peopleOf, fetchConversations } from './queries';
import { writeConversation } from './cache';
import { type ConversationListState, appendPage } from '../model/conversation-list';
import { errorKey } from '@/shared/i18n';
import { notifications } from '@/shared/lib/notifications';
function accessLossCode(error: unknown) {
  return (
    isApiError(error) &&
    (error.is(ErrorCodes.NOT_A_MEMBER) || error.is(ErrorCodes.ORGANIZATION_NOT_FOUND))
  );
}

// src/features/conversations/api/mutations.ts — addition
export function useMarkReadMutation(orgId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  return useMutation({
    mutationKey: mutationKeys.markRead(orgId, conversationId),
    scope: { id: `read:${conversationId}` },
    retry: shouldRetryIdempotentWrite, // TRD 7.3
    retryDelay: writeRetryDelay,
    mutationFn: async (lastReadSeq: Seq) =>
      checkConversation(
        await unwrapModel<Conversation>(
          api.PUT('/v1/orgs/{orgId}/conversations/{id}/read', {
            params: { path: { orgId, id: conversationId } },
            body: { lastReadSeq },
          }),
        ),
      ),
    onSuccess: (conversation) => {
      writeConversation(client, orgId, conversation); // maximum merge: the badge goes down, never up
    },
  });
}

import type { Seq } from '@/shared/lib/seq';
