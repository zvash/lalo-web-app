import { useWorkspaceMutation, type WorkspaceVariables } from '@/shared/api';
import { useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  type Message,
  queryKeys,
  mutationKeys,
  useApiClient,
  shouldRetrySend,
  sendRetryDelay,
  checkMessage,
  unwrap,
  isTransientSendError,
  isApiError,
  ErrorCodes,
  markRemoved,
} from '@/shared/api';
import { type ClientMessageId, newClientMessageId } from '@/shared/lib/ids';
import {
  type TimelineWindow,
  useHistory,
  addPending,
  markPending,
  removePending,
  applySentMessage,
} from '@/features/timeline';
import { writeMessageCreated } from '@/features/conversations';

export interface SendVariables {
  readonly clientMessageId: ClientMessageId;
  readonly text: string;
}

export function useSendMessage(
  workspaceId: string,
  conversationId: string,
  meId: string,
  peerId: string | null,
) {
  const api = useApiClient();
  const { mutateAsync: loadHistory } = useHistory(workspaceId, conversationId);
  const client = useQueryClient();
  // useMemo: a new key array on every render would give every callback below a new identity, and through
  // onSendAction every MessageRow would re-render (E3).
  const timelineKey = useMemo(
    () => queryKeys.timeline(workspaceId, conversationId),
    [workspaceId, conversationId],
  );
  const writeWindow = useCallback(
    (update: (w: TimelineWindow) => TimelineWindow) => {
      client.setQueryData<TimelineWindow>(timelineKey, (w) => (w === undefined ? w : update(w)));
    },
    [client, timelineKey],
  );

  const { mutate } = useWorkspaceMutation(workspaceId, {
    mutationKey: mutationKeys.send(workspaceId, conversationId),
    scope: { id: `send:${conversationId}` }, // E5: one queue per conversation keeps the order (TRD 7.7 rule 2)
    networkMode: 'online', // TRD 7.7 rule 3: wait while the browser is offline
    retry: shouldRetrySend, // up to 5 attempts, 429 included (Q7)
    retryDelay: sendRetryDelay, // 1, 2, 4, 8 s + jitter, at least Retry-After
    // Runs at once, even when the mutation waits behind another send in the scope: the row appears immediately.
    onMutate: ({ input: { clientMessageId, text } }: WorkspaceVariables<SendVariables>) => {
      writeWindow((w) =>
        addPending(w, { clientMessageId, text, createdAt: new Date().toISOString() }),
      );
    },
    // Called again for every retry WITH THE SAME VARIABLES: the same clientMessageId (CHT-07).
    mutationFn: async ({
      workspaceId,
      input: { clientMessageId, text },
    }: WorkspaceVariables<SendVariables>) => {
      try {
        // A latest-page response must not overwrite the confirmation of this send.
        if (client.getQueryData<TimelineWindow>(timelineKey)?.hasNewer)
          await loadHistory({ kind: 'latest' });
        if (!client.getQueryData(timelineKey)) return;
        return checkMessage(
          await unwrap<Message>(
            api.POST('/v1/workspaces/{workspaceId}/conversations/{id}/messages', {
              params: { path: { workspaceId, id: conversationId } },
              body: { clientMessageId, text },
            }),
          ),
        );
      } catch (error) {
        if (isTransientSendError(error))
          writeWindow((w) => markPending(w, clientMessageId, 'retrying', null));
        throw error;
      }
    },
    // These callbacks live with the mutation, so they run even after the person left the conversation (E5).
    onSuccess: async (message) => {
      if (!message || !client.getQueryData(timelineKey)) return;
      writeMessageCreated(client, workspaceId, conversationId, message, meId); // list: to the top, my read position
      await applySentMessage(api, client, workspaceId, conversationId, message); // the next send waits for this
    },
    onError: (error, { input: { clientMessageId } }) => {
      writeWindow((w) =>
        markPending(w, clientMessageId, 'failed', isApiError(error) ? error.code : null),
      );
      // CHT-12, Q10: the peer left — names become "Removed member" and the composer is disabled.
      if (isApiError(error) && error.is(ErrorCodes.PARTICIPANT_NOT_ACTIVE) && peerId !== null)
        markRemoved(client, workspaceId, peerId);
    },
  });

  /** TRD 7.7 rule 1: the clientMessageId is created HERE, once, before the first attempt. */
  const send = useCallback(
    (text: string) => {
      mutate({ clientMessageId: newClientMessageId(), text });
    },
    [mutate],
  );
  /** A failed row's "Retry" (Q9): the SAME clientMessageId and text, from the pending item. */
  const retry = useCallback(
    (key: string) => {
      const item = client
        .getQueryData<TimelineWindow>(timelineKey)
        ?.pending.find((p) => p.clientMessageId === key);
      if (item !== undefined) mutate({ clientMessageId: item.clientMessageId, text: item.text });
    },
    [client, timelineKey, mutate],
  );
  /** A failed row's "Delete": forget the local copy only (TRD 7.7 rule 4). */
  const discard = useCallback(
    (key: string) => {
      writeWindow((w) => {
        const item = w.pending.find((p) => p.clientMessageId === key);
        return item === undefined ? w : removePending(w, item.clientMessageId);
      });
    },
    [writeWindow],
  );
  return { send, retry, discard };
}
