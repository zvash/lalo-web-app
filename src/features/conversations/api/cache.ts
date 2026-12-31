import type { QueryClient } from '@tanstack/react-query';
import {
  type Conversation,
  type ApiClient,
  type Message,
  type MessageChange,
  queryKeys,
  writePeople,
} from '@/shared/api';
import { predatesDeparture } from './departures';
import type { Seq } from '@/shared/lib/seq';
import { conversationQuery, peopleOf, updateConversationList } from './queries';
import {
  type ConversationListState,
  applyRead,
  conversationAfterRead,
  mergeConversation,
  upsert,
  applyMessageCreated,
  applyMessageDeleted,
  applyMessageUpdated,
  conversationAfterMessage,
} from '../model/conversation-list';

export function writeConversation(
  client: QueryClient,
  workspaceId: string,
  conversation: Conversation,
): void {
  if (predatesDeparture(client, workspaceId, conversation)) return;
  writePeople(client, workspaceId, peopleOf([conversation]));
  updateConversationList(client, workspaceId, (s) => upsert(s, conversation));
  client.setQueryData<Conversation>(queryKeys.conversation(workspaceId, conversation.id), (old) =>
    old === undefined ? conversation : mergeConversation(old, conversation),
  );
}

/** A message I sent (Step 9.1) or, in F5, any new message: list and detail. */
export function writeMessageCreated(
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  message: Message,
  meId: string,
): void {
  const detail = client.getQueryData<Conversation>(
    queryKeys.conversation(workspaceId, conversationId),
  );
  updateConversationList(client, workspaceId, (s) => {
    // TRD 7.5: an unknown conversation (opened by URL, beyond the loaded pages) is upserted from its detail first.
    const known =
      s.items.some((c) => c.id === conversationId) || detail === undefined ? s : upsert(s, detail);
    return applyMessageCreated(known, conversationId, message, meId);
  });
  client.setQueryData<Conversation>(queryKeys.conversation(workspaceId, conversationId), (d) =>
    d === undefined ? d : conversationAfterMessage(d, message, meId),
  );
}

/** An edit or delete answer (Step 10.1) or, in F5, an event: the preview, if it shows this message. */
export function writeMessageChanged(
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  change: MessageChange,
): void {
  updateConversationList(client, workspaceId, (s) =>
    'deletedAt' in change
      ? applyMessageDeleted(s, conversationId, change)
      : applyMessageUpdated(s, conversationId, change),
  );
}

/** F5 conversation.read: my read position from another device (CHT-11), list and detail, by maximum. */
export function writeRead(
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  lastReadSeq: Seq,
): void {
  updateConversationList(client, workspaceId, (s) => applyRead(s, conversationId, lastReadSeq));
  client.setQueryData<Conversation>(queryKeys.conversation(workspaceId, conversationId), (d) =>
    d === undefined ? d : conversationAfterRead(d, lastReadSeq),
  );
}

/** True when the cached list of the organization has this conversation. */
export function listHas(client: QueryClient, workspaceId: string, conversationId: string): boolean {
  return listedConversation(client, workspaceId, conversationId) !== undefined;
}

export function listedConversation(
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
) {
  return client
    .getQueryData<ConversationListState>(queryKeys.conversations(workspaceId))
    ?.items.find((c) => c.id === conversationId);
}
/** True when the organization's conversation list is cached (a screen showed it). */
export function listCached(client: QueryClient, workspaceId: string): boolean {
  return (
    client.getQueryData<ConversationListState>(queryKeys.conversations(workspaceId)) !== undefined
  );
}

/**
 * F5: GET /conversations/{id} and upsert it (its queryFn writes the list, the detail and the names, Step 6.1).
 * For conversation.created / joined / updated, and a message for a conversation the list does not have (TRD 7.5).
 */
export async function refreshConversation(
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
): Promise<void> {
  // A read already in flight can predate the change that triggered this refresh.
  const options = conversationQuery(api, workspaceId, conversationId);
  void client.cancelQueries({ queryKey: options.queryKey, exact: true });
  await client.query({ ...options, staleTime: 0 });
}
