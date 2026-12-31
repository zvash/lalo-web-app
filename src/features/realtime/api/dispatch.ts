import type { QueryClient } from '@tanstack/react-query';
import { invalidateGroupMembers, queryKeys, type ApiClient, type Me } from '@/shared/api';
import {
  listCached,
  listHas,
  listedConversation,
  refreshConversation,
  recordDeparture,
  writeMessageChanged,
  writeMessageCreated,
  writeRead,
} from '@/features/conversations';
import {
  applyLiveMessage,
  applyLivePatch,
  changesMembers,
  repairNames,
  type TimelineWindow,
} from '@/features/timeline';
import {
  deletionOf,
  editOf,
  messageOf,
  type WorkspaceEvent,
  type ParsedFrame,
} from '../model/events';
import { createSerialQueue } from '../model/serial';

export type RemovalReason = 'left' | 'removed' | 'accountDeleted' | null; // rtl-check-ignore: contract values, not CSS classes
/** F6: why a group left me (conversation.left reasons, contracts/realtime). */
export type GroupLeftReason = 'left' | 'removed' | 'leftWorkspace'; // rtl-check-ignore: contract values

export const memberWorkspaceIds = (rows: { workspaceId: string }[] | undefined) =>
  rows?.map((row) => row.workspaceId) ?? [];

export interface DispatchDeps {
  readonly api: ApiClient;
  readonly client: QueryClient;
  /** TRD 7.9: the one organization exit (app/access-loss.ts). */
  readonly leaveWorkspace: (workspaceId: string, reason: RemovalReason) => void;
  /** Q1: a group I am no longer in (app/conversation-exit.ts). F6: with the reason, for the notice (Q18). */
  readonly leaveConversation: (
    workspaceId: string,
    conversationId: string,
    reason: GroupLeftReason,
  ) => void | Promise<void>;
  readonly onError: (error: unknown) => void;
}

type ConversationEvent = Exclude<
  WorkspaceEvent,
  { type: 'membership.removed' | 'conversation.left' }
>;

/**
 * TRD 7.8.6: one handler per event type. Handlers only call the cache writers that conversations and timeline own
 * (TRD 6.2, Q13); the reducers decide (version gates, maximum merges, gaps). Events of one conversation run one after
 * another (serial.ts), so a gap fill ends before the next event of that conversation applies.
 */
export function createDispatcher(deps: DispatchDeps): (event: WorkspaceEvent) => void {
  const { api, client } = deps;
  const queue = createSerialQueue(deps.onError);
  const exitedAt = new Map<string, number>(); // workspace → when we left it (Q6)
  // A later join can restore access. A delayed departure must never undo a newer join.
  const membershipSeq = new Map<string, number>();
  const leftConversations = new Set<string>();

  const workspaces = () => client.getQueryData<{ workspaceId: string }[]>(queryKeys.workspaces());
  /** Q6: ignore events after leaving until GET /v1/me/workspaces confirms membership again. */
  function isMine(workspaceId: string): boolean {
    const left = exitedAt.get(workspaceId);
    if (
      left !== undefined &&
      (client.getQueryState(queryKeys.workspaces())?.dataUpdatedAt ?? 0) <= left
    )
      return false;
    return memberWorkspaceIds(workspaces()).includes(workspaceId);
  }

  async function apply(event: ConversationEvent): Promise<void> {
    const { workspaceId } = event;
    const conversationId = event.data.conversationId;
    if (!isMine(workspaceId)) return;
    const list = client
      .getQueryCache()
      .find({ queryKey: queryKeys.conversations(workspaceId), exact: true });
    if (
      list?.state.fetchStatus === 'fetching' &&
      (list.state.data === undefined || event.type === 'conversation.joined')
    ) {
      // A refetch started before admission can omit the group entirely.
      // Wait for that exact request, even when the cached page still looks fresh.
      await list.promise?.catch(() => undefined);
      if (!isMine(workspaceId)) return;
    }
    if (event.type === 'conversation.joined') {
      const { seq } = event.data;
      if (seq <= (membershipSeq.get(conversationId) ?? 0)) return;
      if (leftConversations.has(conversationId) || listCached(client, workspaceId))
        await refreshConversation(api, client, workspaceId, conversationId);
      if (seq > (membershipSeq.get(conversationId) ?? 0)) {
        membershipSeq.set(conversationId, seq);
        leftConversations.delete(conversationId);
      }
      return;
    }
    if (leftConversations.has(conversationId)) return;
    switch (event.type) {
      case 'message.created': {
        const incoming = messageOf(event);
        // TRD 7.5: a message for a conversation the shown list does not have → load it first, then count it.
        if (listCached(client, workspaceId) && !listHas(client, workspaceId, conversationId))
          await refreshConversation(api, client, workspaceId, conversationId);
        if (!isMine(workspaceId) || leftConversations.has(conversationId)) return;
        // A history repair can succeed even when the summary request fails.
        const cached = client
          .getQueryData<TimelineWindow>(queryKeys.timeline(workspaceId, conversationId))
          ?.messages.find((m) => m.id === incoming.id);
        const message = cached && cached.version > incoming.version ? cached : incoming;
        writeMessageCreated(
          client,
          workspaceId,
          conversationId,
          message,
          client.getQueryData<Me>(queryKeys.me())?.userId ?? '',
        );
        await applyLiveMessage(
          api,
          client,
          workspaceId,
          conversationId,
          message,
          event.data.message.previousSeq,
        );
        // F6: a membership SYSTEM message changes the member list (reloads only if the details are open).
        if (message.system !== null && changesMembers(message.system))
          invalidateGroupMembers(client, workspaceId, conversationId);
        // F6 (Q3): names for people the cache does not know yet (a new member, the people of a SYSTEM row).
        await repairNames(api, client, workspaceId, conversationId, message).catch(deps.onError);
        return;
      }
      case 'message.updated':
      case 'message.deleted': {
        const change = event.type === 'message.updated' ? editOf(event) : deletionOf(event);
        // A patch arriving before its create has no preview to patch yet.
        // Get the current summary before the queued create can expose old text.
        const listed = listedConversation(client, workspaceId, conversationId);
        if (listCached(client, workspaceId) && (!listed || change.seq > listed.lastSeq)) {
          await refreshConversation(api, client, workspaceId, conversationId).catch(deps.onError);
          if (!isMine(workspaceId) || leftConversations.has(conversationId)) return;
        }
        writeMessageChanged(client, workspaceId, conversationId, change);
        await applyLivePatch(api, client, workspaceId, conversationId, change);
        return;
      }
      case 'conversation.read':
        writeRead(client, workspaceId, conversationId, event.data.lastReadSeq);
        return;
      case 'conversation.created':
        // Both kinds go into the one list (F4 Q1); the summary is personal, so it comes from REST.
        if (listCached(client, workspaceId) && !listHas(client, workspaceId, conversationId))
          await refreshConversation(api, client, workspaceId, conversationId);
        return;
      case 'conversation.updated':
        // Q1 (F6 Q17): name, creator and member count from REST, which is never older than the event.
        invalidateGroupMembers(client, workspaceId, conversationId);
        if (listHas(client, workspaceId, conversationId))
          await refreshConversation(api, client, workspaceId, conversationId);
        return;
    }
  }

  return function dispatch(event) {
    if (!isMine(event.workspaceId)) return;
    if (event.type === 'membership.removed') {
      exitedAt.set(event.workspaceId, Date.now());
      deps.leaveWorkspace(event.workspaceId, event.data.reason); // ID-11
      return;
    }
    const conversationId = event.data.conversationId;
    if (leftConversations.has(conversationId)) {
      // A missed admission also appears in REST as a group with a newer SYSTEM row.
      // An old list still awaiting removal cannot establish access.
      const restored = listedConversation(client, event.workspaceId, conversationId);
      if (
        restored?.kind === 'GROUP' &&
        restored.lastSeq > (membershipSeq.get(conversationId) ?? 0)
      ) {
        membershipSeq.set(conversationId, restored.lastSeq);
        leftConversations.delete(conversationId);
      }
    }
    if (event.type === 'conversation.left') {
      if (event.data.seq <= (membershipSeq.get(conversationId) ?? 0)) return;
      const listed = listedConversation(client, event.workspaceId, conversationId);
      if (listed?.kind === 'GROUP' && listed.lastSeq > event.data.seq) return;
      recordDeparture(client, event.workspaceId, conversationId, event.data.seq, 'event');
      membershipSeq.set(conversationId, event.data.seq);
      // A second, higher departure can interrupt a pending read for a rejoin.
      leftConversations.add(conversationId);
      const { workspaceId } = event;
      const exit = Promise.resolve(
        deps.leaveConversation(workspaceId, conversationId, event.data.reason),
      ).catch(deps.onError);
      // Start immediately, but do not let the next admission race the old cleanup.
      void queue.run(conversationId, () => exit);
      return;
    }
    void queue.run(conversationId, () => apply(event));
  };
}

/**
 * TRD 7.10: a frame that failed parsing is dropped. When it names a conversation, reload that conversation's
 * screens over REST, so a lost change shows anyway. Logs only the type, never the content (TRD 10.8).
 */
export function createInvalidFrameHandler(client: QueryClient) {
  return (frame: Extract<ParsedFrame, { kind: 'invalid' }>): void => {
    console.warn('Realtime frame dropped', { type: frame.type ?? 'unknown' });
    if (frame.workspaceId === null || frame.conversationId === null) return;
    void client.invalidateQueries({
      queryKey: queryKeys.conversations(frame.workspaceId),
      exact: true,
    });
    void client.invalidateQueries({
      queryKey: queryKeys.timeline(frame.workspaceId, frame.conversationId),
    });
  };
}
