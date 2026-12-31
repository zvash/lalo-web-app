import { useQuery, useQueryClient } from '@tanstack/react-query';
import { personName, useApiClient, type Conversation } from '@/shared/api';
import { useLabelString, usePerson } from '@/features/members';
import { isGone } from '../api/departures';
import { conversationQuery, conversationsQuery } from '../api/queries';

export interface ConversationPlace {
  readonly kind: Conversation['kind'];
  /** The group name, or the label of the other person (TRD 8.11). User content: put it into a <bdi>. */
  readonly name: string;
}

/**
 * The name of a conversation that is not open, for example the place of a search result. The sidebar list usually has
 * it; otherwise the detail is read once (F8 Q5). Null while it loads, and for a conversation that I left or that does
 * not exist.
 */
export function useConversationPlace(
  workspaceId: string,
  conversationId: string,
): ConversationPlace | null {
  const api = useApiClient();
  const client = useQueryClient();
  const id = conversationId.toLowerCase();
  const list = useQuery({
    ...conversationsQuery(api, workspaceId),
    select: (state) => state.items.find((c) => c.id === id) ?? null,
  });
  const detail = useQuery({
    ...conversationQuery(api, workspaceId, id),
    // The list is loaded and does not have it, and the exit did not remove it (D-18).
    enabled: id !== '' && list.data === null && !isGone(client, workspaceId, id),
  });
  const conversation = list.data ?? detail.data;
  const peer = usePerson(
    workspaceId,
    conversation?.otherUserId ?? '',
    conversation?.otherUser ? personName(conversation.otherUser) : undefined,
  );
  const peerLabel = useLabelString(peer);
  if (conversation === undefined) return null;
  return {
    kind: conversation.kind,
    name: conversation.kind === 'GROUP' ? (conversation.name ?? '') : peerLabel,
  };
}
