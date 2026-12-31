import { useWorkspaceMutation, type WorkspaceVariables } from '@/shared/api';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import {
  type Message,
  type ApiClient,
  queryKeys,
  mutationKeys,
  useApiClient,
  shouldRetryIdempotentWrite,
  writeRetryDelay,
  checkMessage,
  unwrap,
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

type Change =
  | { readonly kind: 'edit'; readonly messageId: string; readonly text: string }
  | { readonly kind: 'delete'; readonly messageId: string };

/** CHT-14, CHT-15: one hook, one queue per conversation (E7), optimistic with a version-aware rollback. */
export function useMessageChange(workspaceId: string, conversationId: string) {
  const api = useApiClient();
  const client = useQueryClient();
  const key = queryKeys.timeline(workspaceId, conversationId);
  return useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.editMessage(workspaceId, conversationId),
    scope: { id: `change:${conversationId}` },
    retry: shouldRetryIdempotentWrite, // TRD 7.3: network, 408, 5xx; 3 retries
    retryDelay: writeRetryDelay,
    onMutate: ({ input: change }: WorkspaceVariables<Change>) => {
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
    mutationFn: async ({ workspaceId, input: change }: WorkspaceVariables<Change>) => {
      const path = { workspaceId, id: conversationId, messageId: change.messageId };
      const message =
        change.kind === 'edit'
          ? await unwrap<Message>(
              api.PATCH('/v1/workspaces/{workspaceId}/conversations/{id}/messages/{messageId}', {
                params: { path },
                body: { text: change.text },
              }),
            )
          : await unwrap<Message>(
              api.DELETE('/v1/workspaces/{workspaceId}/conversations/{id}/messages/{messageId}', {
                params: { path },
              }),
            );
      return checkMessage(message);
    },
    onSuccess: (message) => {
      const change = changeOf(message);
      client.setQueryData<TimelineWindow>(key, (w) => w && applyMessagePatch(w, change));
      writeMessageChanged(client, workspaceId, conversationId, change); // the sidebar preview, if it shows this message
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
        void reloadMessage(api, client, workspaceId, conversationId, before.seq).catch(
          (failure: unknown) => {
            notifications.notify({ kind: 'error', key: errorKey(failure) });
          },
        );
    },
  });
}

async function reloadMessage(
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  seq: Seq,
) {
  const page = await fetchHistory(api, client, workspaceId, conversationId, {
    afterSeq: seq - 1,
    beforeSeq: seq + 1,
  });
  const message = page.items[0];
  if (message !== undefined)
    writeMessageChanged(client, workspaceId, conversationId, changeOf(message));
  if (message !== undefined)
    client.setQueryData<TimelineWindow>(
      queryKeys.timeline(workspaceId, conversationId),
      (w) => w && applyMessagePatch(w, changeOf(message)),
    );
}
