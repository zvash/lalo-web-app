// src/features/timeline/api/message-changes.ts
type Change =
  | { readonly kind: 'edit'; readonly messageId: string; readonly text: string }
  | { readonly kind: 'delete'; readonly messageId: string };

/** CHT-14, CHT-15: one hook, one queue per conversation (E7), optimistic with a version-aware rollback. */
export function useMessageChange(orgId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  const key = queryKeys.timeline(orgId, conversationId);
  return useMutation({
    mutationKey: mutationKeys.editMessage(orgId, conversationId),
    scope: { id: `change:${conversationId}` },
    retry: shouldRetryIdempotentWrite, // TRD 7.3: network, 408, 5xx; 3 retries
    retryDelay: writeRetryDelay,
    onMutate: (change: Change) => {
      const before = findMessage(client.getQueryData<TimelineWindow>(key), change.messageId);
      const at = new Date().toISOString();
      client.setQueryData<TimelineWindow>(key, (w) =>
        w === undefined
          ? w
          : change.kind === 'edit'
            ? applyLocalEdit(w, change.messageId, change.text, at)
            : applyLocalDelete(w, change.messageId, at),
      );
      return { before };
    },
    mutationFn: async (change: Change) => {
      const path = { orgId, id: conversationId, messageId: change.messageId };
      const message =
        change.kind === 'edit'
          ? await unwrapModel<Message>(
              api.PATCH('/v1/orgs/{orgId}/conversations/{id}/messages/{messageId}', {
                params: { path },
                body: { text: change.text },
              }),
            )
          : await unwrapModel<Message>(
              api.DELETE('/v1/orgs/{orgId}/conversations/{id}/messages/{messageId}', {
                params: { path },
              }),
            );
      return checkMessage(message);
    },
    onSuccess: (message) => {
      const change = changeOf(message);
      client.setQueryData<TimelineWindow>(key, (w) => w && applyMessagePatch(w, change));
      writeMessageChanged(client, orgId, conversationId, change); // the sidebar preview, if it shows this message
    },
    onError: (error, _change, context) => {
      const before = context?.before;
      if (before !== undefined)
        client.setQueryData<TimelineWindow>(key, (w) => w && restoreMessage(w, before));
      if (
        isApiError(error) &&
        (error.is(ErrorCodes.CONVERSATION_NOT_FOUND) || error.is(ErrorCodes.NOT_A_MEMBER))
      )
        return; // global
      notifications.notify({ kind: 'error', key: errorKey(error) });
      // TRD 7.7: deleted elsewhere — load that one message again to show the tombstone.
      if (isApiError(error) && error.is(ErrorCodes.MESSAGE_DELETED) && before !== undefined)
        void reloadMessage(api, client, orgId, conversationId, before.seq).catch(
          (failure: unknown) => {
            notifications.notify({ kind: 'error', key: errorKey(failure) });
          },
        );
    },
  });
}

async function reloadMessage(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
  seq: Seq,
) {
  const page = await fetchHistory(api, client, orgId, conversationId, {
    afterSeq: seq - 1,
    beforeSeq: seq + 1,
  });
  const message = page.items[0];
  if (message !== undefined) writeMessageChanged(client, orgId, conversationId, changeOf(message));
  if (message !== undefined)
    client.setQueryData<TimelineWindow>(
      queryKeys.timeline(orgId, conversationId),
      (w) => w && applyMessagePatch(w, changeOf(message)),
    );
}

import { type QueryClient, useQueryClient, useMutation } from '@tanstack/react-query';
import {
  type Message,
  type LaloApiClient,
  queryKeys,
  mutationKeys,
  useApiClient,
  shouldRetryIdempotentWrite,
  writeRetryDelay,
  checkMessage,
  unwrapModel,
  isApiError,
  ErrorCodes,
  changeOf,
} from '@/shared/api';
import type { Seq } from '@/shared/lib/seq';
import {
  type TimelineWindow,
  findMessage,
  applyLocalEdit,
  applyLocalDelete,
  restoreMessage,
  applyMessagePatch,
} from '../model/timeline-window';
import { writeMessageChanged } from '@/features/conversations';
import { fetchHistory } from './history-api';
import { notifications } from '@/shared/lib/notifications';
import { errorKey } from '@/shared/i18n';
