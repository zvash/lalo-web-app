// src/features/conversations/api/cache.ts — every conversation response goes through here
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

import type { QueryClient } from '@tanstack/react-query';
import {
  type Conversation,
  type Message,
  type MessageChange,
  queryKeys,
  writePeople,
} from '@/shared/api';
import { peopleOf } from './queries';
import {
  type ConversationListState,
  mergeConversation,
  upsert,
  applyMessageCreated,
  applyMessageDeleted,
  applyMessageUpdated,
  conversationAfterMessage,
} from '../model/conversation-list';
