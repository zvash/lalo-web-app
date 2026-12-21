import type { QueryClient } from '@tanstack/react-query';
import {
  type Conversation,
  type LaloApiClient,
  type Message,
  type MessageChange,
  queryKeys,
  writePeople,
} from '@/shared/api';
import type { Seq } from '@/shared/lib/seq';
import { conversationQuery, peopleOf } from './queries';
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
  orgId: string,
  conversation: Conversation,
): void {
  writePeople(client, orgId, peopleOf([conversation]));
  client.setQueryData<ConversationListState>(
    queryKeys.conversations(orgId),
    (s) => s && upsert(s, conversation),
  );
  client.setQueryData<Conversation>(queryKeys.conversation(orgId, conversation.id), (old) =>
    old === undefined ? conversation : mergeConversation(old, conversation),
  );
}

/** A message I sent (Step 9.1) or, in F5, any new message: list and detail. */
export function writeMessageCreated(
  client: QueryClient,
  orgId: string,
  conversationId: string,
  message: Message,
  meId: string,
): void {
  const detail = client.getQueryData<Conversation>(queryKeys.conversation(orgId, conversationId));
  client.setQueryData<ConversationListState>(queryKeys.conversations(orgId), (s) => {
    if (s === undefined) return s;
    // TRD 7.5: an unknown conversation (opened by URL, beyond the loaded pages) is upserted from its detail first.
    const known =
      s.items.some((c) => c.id === conversationId) || detail === undefined ? s : upsert(s, detail);
    return applyMessageCreated(known, conversationId, message, meId);
  });
  client.setQueryData<Conversation>(queryKeys.conversation(orgId, conversationId), (d) =>
    d === undefined ? d : conversationAfterMessage(d, message, meId),
  );
}

/** An edit or delete answer (Step 10.1) or, in F5, an event: the preview, if it shows this message. */
export function writeMessageChanged(
  client: QueryClient,
  orgId: string,
  conversationId: string,
  change: MessageChange,
): void {
  client.setQueryData<ConversationListState>(queryKeys.conversations(orgId), (s) =>
    s === undefined
      ? s
      : 'deletedAt' in change
        ? applyMessageDeleted(s, conversationId, change)
        : applyMessageUpdated(s, conversationId, change),
  );
}

/** F5 conversation.read: my read position from another device (CHT-11), list and detail, by maximum. */
export function writeRead(
  client: QueryClient,
  orgId: string,
  conversationId: string,
  lastReadSeq: Seq,
): void {
  client.setQueryData<ConversationListState>(queryKeys.conversations(orgId), (s) =>
    s === undefined ? s : applyRead(s, conversationId, lastReadSeq),
  );
  client.setQueryData<Conversation>(queryKeys.conversation(orgId, conversationId), (d) =>
    d === undefined ? d : conversationAfterRead(d, lastReadSeq),
  );
}

/** True when the cached list of the organization has this conversation. */
export function listHas(client: QueryClient, orgId: string, conversationId: string): boolean {
  const list = client.getQueryData<ConversationListState>(queryKeys.conversations(orgId));
  return list?.items.some((c) => c.id === conversationId) ?? false;
}
/** True when the organization's conversation list is cached (a screen showed it). */
export function listCached(client: QueryClient, orgId: string): boolean {
  return client.getQueryData<ConversationListState>(queryKeys.conversations(orgId)) !== undefined;
}

/**
 * F5: GET /conversations/{id} and upsert it (its queryFn writes the list, the detail and the names, Step 6.1).
 * For conversation.created / joined / updated, and a message for a conversation the list does not have (TRD 7.5).
 */
export async function refreshConversation(
  api: LaloApiClient,
  client: QueryClient,
  orgId: string,
  conversationId: string,
): Promise<void> {
  await client.query({ ...conversationQuery(api, orgId, conversationId), staleTime: 0 });
}
