import { QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { queryKeys, type Conversation } from '@/shared/api';
import {
  conversationQuery,
  writeConversation,
  type ConversationListState,
} from '@/features/conversations';
import type { TimelineWindow } from '@/features/timeline';
import { isWorkspaceEvent, parseFrame, type WorkspaceEvent } from '../model/events';
import {
  CONVERSATION,
  ORG,
  conversationCreatedDirect,
  conversationLeft,
  conversationJoined,
  conversationRead,
  conversationUpdated,
  membershipRemoved,
  PEER,
  SENDER,
  systemMessageCreated,
  messageCreated,
  messageUpdated,
  messageDeleted,
} from '../model/frames.test-data';
import { createReconciler } from './reconcile';
import { createDispatcher } from './dispatch';
import { conversation, fakeBackend, meWith, msg } from './fake-backend.test-data';

const event = (frame: Record<string, unknown>): WorkspaceEvent => {
  const parsed = parseFrame(JSON.stringify(frame));
  if (parsed.kind !== 'event' || !isWorkspaceEvent(parsed.event)) throw new Error('fixture');
  return parsed.event;
};
/** The pushed frame of a message that the fake server also has (same id, seq and text). */
const push = (seq: number) => {
  const m = msg(seq);
  return event(messageCreated(seq, { id: m.id, text: m.text, createdAt: m.createdAt }));
};
const seqs = (w: TimelineWindow | undefined) => w?.messages.map((m) => m.seq) ?? [];

function setup(serverSeqs: number) {
  const backend = fakeBackend(Array.from({ length: serverSeqs }, (_, i) => msg(i + 1)));
  const leaveWorkspace = vi.fn();
  const leaveConversation = vi.fn();
  const dispatch = createDispatcher({
    api: backend.api,
    client: backend.client,
    leaveWorkspace,
    leaveConversation,
    onError: (e: unknown) => {
      throw e;
    },
  });
  const timeline = () =>
    backend.client.getQueryData<TimelineWindow>(queryKeys.timeline(ORG, CONVERSATION));
  const list = () =>
    backend.client.getQueryData<ConversationListState>(queryKeys.conversations(ORG));
  return { ...backend, dispatch, leaveWorkspace, leaveConversation, timeline, list };
}

const recover = (s: ReturnType<typeof setup>) =>
  createReconciler(s)(
    { workspaceIds: [ORG], heartbeatIntervalMs: 25_000 },
    new AbortController().signal,
  );
describe('dispatcher (TRD 7.8.6)', () => {
  it('CHT-05: a message at the live end is appended, the list item counts it, no request', async () => {
    const s = setup(41); // the server already has 41; the app shows 1–40
    s.messages.pop();
    await s.show();
    s.messages.push(msg(41));
    s.dispatch(push(41));
    await vi.waitFor(() => {
      expect(seqs(s.timeline()).at(-1)).toBe(41);
    });
    expect(s.list()?.items[0]?.unreadCount).toBe(1);
    expect(s.requests).toEqual([]);
  });

  it('TRD 7.6: a matching previousSeq skips unrelated sequence numbers without a request', async () => {
    const s = setup(40);
    await s.show();
    s.dispatch(event(messageCreated(44, { previousSeq: 40 })));
    await vi.waitFor(() => {
      expect(seqs(s.timeline()).slice(-2)).toEqual([40, 44]);
    });
    expect(s.requests).toEqual([]);
  });
  it('CHT-09: seq 41 then 44 → one gap fill (afterSeq 41, beforeSeq 44), then 42–44 in order', async () => {
    const s = setup(40);
    await s.show();
    s.messages.push(msg(41), msg(42), msg(43), msg(44));
    s.dispatch(push(41));
    s.dispatch(push(44));
    await vi.waitFor(() => {
      expect(seqs(s.timeline()).slice(-4)).toEqual([41, 42, 43, 44]);
    });
    const fills = s.historyRequests();
    expect(fills).toHaveLength(1);
    expect(fills[0]?.searchParams.get('afterSeq')).toBe('41');
    expect(fills[0]?.searchParams.get('beforeSeq')).toBe('44');
  });

  it.each(['edit', 'delete'])(
    'FQA-08: a late create preserves the %s in the timeline, list and detail',
    async (kind) => {
      const s = setup(40);
      await s.show();
      const at = '2026-12-08T10:00:00Z';
      const latest = msg(
        41,
        kind === 'edit'
          ? { version: 2, text: 'edited', editedAt: at }
          : { version: 2, text: null, deletedAt: at },
      );
      s.messages.push(latest);
      s.dispatch(event(kind === 'edit' ? messageUpdated(41, 2, 'edited') : messageDeleted(41)));
      s.dispatch(push(41));
      // A later read in the same queue confirms both handlers have finished.
      s.dispatch(event(conversationRead(41)));
      await vi.waitFor(() => {
        expect(s.list()?.items[0]?.lastReadSeq).toBe(41);
      });
      const expected = { seq: 41, version: 2, text: latest.text, deletedAt: latest.deletedAt };
      expect(s.timeline()?.messages.at(-1)).toMatchObject(expected);
      expect(seqs(s.timeline()).filter((x) => x === 41)).toHaveLength(1);
      expect(s.list()?.items[0]?.lastMessage).toMatchObject(expected);
      expect(
        s.client.getQueryData<Conversation>(queryKeys.conversation(ORG, CONVERSATION))?.lastMessage,
      ).toMatchObject(expected);
    },
  );

  it('FQA-08: a deletion before creation also protects an unopened timeline’s preview', async () => {
    const s = setup(40);
    const hide = await s.show();
    hide();
    s.client.removeQueries({ queryKey: queryKeys.timeline(ORG, CONVERSATION) });
    s.messages.push(msg(41, { version: 2, text: null, deletedAt: '2026-12-08T10:00:00Z' }));
    s.dispatch(event(messageDeleted(41)));
    s.dispatch(push(41));
    s.dispatch(event(conversationRead(41)));
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.lastReadSeq).toBe(41);
    });
    expect(s.list()?.items[0]?.lastMessage).toMatchObject({ version: 2, text: null });
    expect(s.historyRequests()).toHaveLength(0);
  });

  it('CHT-11: conversation.read from another device clears the unread count', async () => {
    const s = setup(40);
    await s.show();
    s.dispatch(push(41));
    s.messages.push(msg(41));
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.unreadCount).toBe(1);
    });
    s.dispatch(event(conversationRead(41)));
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.unreadCount).toBe(0);
    });
  });

  it('ID-11: membership.removed leaves the organization once and ignores its later frames', async () => {
    const s = setup(40);
    await s.show();
    s.dispatch(event(membershipRemoved('removed')));
    s.dispatch(event(membershipRemoved('removed')));
    s.dispatch(push(41));
    expect(s.leaveWorkspace).toHaveBeenCalledTimes(1);
    expect(s.leaveWorkspace).toHaveBeenCalledWith(ORG, 'removed');
    await vi.waitFor(() => {
      expect(s.client.isFetching()).toBe(0);
    });
    expect(seqs(s.timeline()).at(-1)).toBe(40);
  });

  it('ID-11: a queued message cannot update the list after membership removal', async () => {
    const s = setup(40);
    await s.show();
    const before = s.list();
    s.dispatch(push(41));
    s.dispatch(event(membershipRemoved('removed')));
    await Promise.resolve(); // let the serial queue start the pending task
    expect(s.list()).toBe(before);
  });

  it('Q6: frames of an organization that is not in my profile are ignored', async () => {
    const s = setup(40);
    await s.show();
    s.client.setQueryData(queryKeys.workspaces(), meWith('0193a2c4-0000-7000-8000-0000000000ff'));
    s.dispatch(push(41));
    await vi.waitFor(() => {
      expect(s.client.isFetching()).toBe(0);
    });
    expect(seqs(s.timeline()).at(-1)).toBe(40);
  });

  it('TRD 7.8.6: conversation.created loads an unknown conversation once; a known one needs no request', async () => {
    const s = setup(40);
    await s.show();
    s.dispatch(event(conversationCreatedDirect())); // already in the list
    const other = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9cff';
    s.dispatch(event(conversationCreatedDirect(other)));
    await vi.waitFor(() => {
      expect(s.requests.map((u) => u.pathname)).toEqual([
        `/v1/workspaces/${ORG}/conversations/${other}`,
      ]);
    });
  });

  it('FQA-08: a push waits for the initial conversation list response', async () => {
    const s = setup(40);
    let release!: (response: Response) => void;
    s.fetch.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const shown = s.show();
    await vi.waitFor(() => {
      expect(s.fetch).toHaveBeenCalledTimes(2);
    });
    s.dispatch(push(41));
    await Promise.resolve();
    release(Response.json({ items: [conversation(40)], nextCursor: null }));
    await shown;
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.lastSeq).toBe(41);
    });
    expect(s.fetch).toHaveBeenCalledTimes(2);
  });

  it('GRP-11: a newer join restores live updates after REST confirms access', async () => {
    const s = setup(40);
    await s.show();
    s.dispatch(event(conversationLeft()));
    s.dispatch(event(conversationJoined())); // seq 7 predates departure at 9
    const join = event(conversationJoined());
    if (join.type !== 'conversation.joined') throw new Error('fixture');
    s.dispatch({ ...join, data: { ...join.data, seq: 10 } });
    s.dispatch(push(41));
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.lastSeq).toBe(41);
    });
    expect(s.requests).toHaveLength(1);
    s.dispatch(event(conversationLeft()));
    expect(s.leaveConversation).toHaveBeenCalledOnce();
  });

  it('GRP-08: a late first page cannot restore a group after departure', async () => {
    const s = setup(8);
    let release!: (response: Response) => void;
    s.fetch.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const shown = s.show();
    await vi.waitFor(() => {
      expect(s.fetch).toHaveBeenCalledTimes(2);
    });
    s.dispatch(event(conversationLeft()));
    expect(s.leaveConversation).toHaveBeenCalledOnce();
    release(Response.json({ items: [{ ...conversation(8), kind: 'GROUP' }], nextCursor: null }));
    await shown;
    expect(s.list()?.items).toEqual([]);
    expect(s.leaveConversation).toHaveBeenCalledOnce();
  });

  it('GRP-08: a background page and a delayed write cannot restore a departed group', async () => {
    const s = setup(8);
    await s.show();
    const key = queryKeys.conversations(ORG);
    const group = conversation(8, { kind: 'GROUP' });
    const peer = conversation(8, { id: PEER });
    let release!: (response: Response) => void;
    s.fetch.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const refresh = s.client.refetchQueries({ queryKey: key });
    await vi.waitFor(() => {
      expect(release).toBeDefined();
    });
    s.dispatch(event(conversationLeft()));
    s.client.setQueryData(key, { ...s.list(), items: [] });
    release(Response.json({ items: [group, peer], nextCursor: null }));
    await refresh;
    expect(s.list()?.items.map((c) => c.id)).toEqual([PEER]);
    writeConversation(s.client, ORG, group);
    expect(s.client.getQueryData(queryKeys.conversation(ORG, CONVERSATION))).toBeUndefined();
    expect(s.list()?.items.map((c) => c.id)).toEqual([PEER]);
  });

  it('GRP-11: a page from before departure preserves a newer admission and its name', async () => {
    const s = setup(8);
    await s.show();
    const key = queryKeys.conversations(ORG);
    s.dispatch(event(conversationLeft()));
    s.client.setQueryData(key, { ...s.list(), items: [] });
    const admitted = conversation(10, { kind: 'GROUP', name: 'New' });
    writeConversation(s.client, ORG, admitted);
    s.fetch.mockResolvedValueOnce(
      Response.json({ items: [conversation(8, { kind: 'GROUP', name: 'Old' })], nextCursor: null }),
    );
    await s.client.refetchQueries({ queryKey: key });
    expect(s.list()?.items).toEqual([admitted]);
  });

  it('GRP-11: a delayed first departure cannot undo a newer REST admission', async () => {
    const s = setup(10);
    await s.show();
    writeConversation(s.client, ORG, conversation(10, { kind: 'GROUP' }));
    s.dispatch(event(conversationLeft()));
    expect(s.leaveConversation).not.toHaveBeenCalled();
  });

  it('GRP-11: a join survives a pending refresh that omits the group', async () => {
    const s = setup(8);
    await s.show();
    const key = queryKeys.conversations(ORG);
    s.client.setQueryData(key, { ...s.list(), items: [] });
    let release!: (response: Response) => void;
    s.fetch.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const refresh = s.client.refetchQueries({ queryKey: key });
    await vi.waitFor(() => {
      expect(release).toBeDefined();
    });
    s.dispatch(event(conversationJoined()));
    await Promise.resolve();
    expect(s.client.isFetching()).toBe(1);
    release(Response.json({ items: [], nextCursor: null }));
    await refresh;
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.lastSeq).toBe(8);
    });
  });

  it('GRP-11: a join waits for navigation and cache removal to finish', async () => {
    const s = setup(8);
    await s.show();
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    s.leaveConversation.mockReturnValue(pending);
    s.dispatch(event(conversationLeft()));
    const join = event(conversationJoined());
    if (join.type !== 'conversation.joined') throw new Error('fixture');
    s.messages.push(msg(9), msg(10));
    s.dispatch({ ...join, data: { ...join.data, seq: 10 } });
    await Promise.resolve();
    await Promise.resolve();
    expect(s.client.isFetching()).toBe(0);
    s.client.setQueryData(queryKeys.conversations(ORG), { ...s.list(), items: [] });
    finish();
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.lastSeq).toBe(10);
    });
  });

  it('GRP-13: an update replaces a detail read that predates the change', async () => {
    const s = setup(8);
    await s.show();
    let release!: (response: Response) => void;
    s.fetch.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const initial = s.client
      .query(conversationQuery(s.api, ORG, CONVERSATION))
      .catch(() => undefined);
    await vi.waitFor(() => {
      expect(release).toBeDefined();
    });
    s.messages.push(msg(9));
    s.dispatch(event(conversationUpdated(4)));
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.lastSeq).toBe(9);
    });
    release(Response.json(conversation(8, { memberCount: 4 })));
    await initial;
    expect(s.list()?.items[0]?.memberCount).toBe(2);
  });

  it('Q1: conversation.left removes the group and drops its late frames', async () => {
    const s = setup(40);
    await s.show();
    s.dispatch(event(conversationLeft('removed')));
    s.dispatch(push(41));
    expect(s.leaveConversation).toHaveBeenCalledWith(ORG, CONVERSATION, 'removed'); // F6: the reason names the notice (Q18)
    await vi.waitFor(() => {
      expect(s.client.isFetching()).toBe(0);
    });
    expect(seqs(s.timeline()).at(-1)).toBe(40);
  });

  it('GRP-11: REST restores a group after a missed join', async () => {
    const s = setup(8);
    await s.show();
    s.dispatch(event(conversationLeft()));
    s.client.setQueryData(queryKeys.conversations(ORG), {
      ...s.list(),
      items: [],
    });
    s.messages.push(msg(9), msg(10));
    const normal = s.fetch.getMockImplementation();
    if (!normal) throw new Error('fixture');
    s.fetch.mockImplementation((req) =>
      new URL(req.url).pathname.endsWith('/conversations')
        ? Promise.resolve(
            Response.json({
              items: [
                conversation(10, {
                  kind: 'GROUP',
                  name: 'Group',
                  otherUser: null,
                  otherUserId: null,
                }),
              ],
              nextCursor: null,
            }),
          )
        : normal(req),
    );
    await recover(s);
    expect(s.list()?.items[0]?.lastSeq).toBe(10);
    s.dispatch(event(conversationLeft())); // late repeat, before the next message
    s.dispatch(push(11));
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.lastSeq).toBe(11);
    });
    s.dispatch(event(conversationLeft()));
    expect(s.leaveConversation).toHaveBeenCalledOnce();
  });

  it('FQA-08: inactive list remains stale after unrelated push', async () => {
    const s = setup(40);
    const hide = await s.show();
    hide();
    await recover(s);
    const stale = () => s.client.getQueryState(queryKeys.conversations(ORG))?.isInvalidated;
    expect(stale()).toBe(true);
    s.dispatch(push(41));
    await vi.waitFor(() => {
      expect(s.list()?.items[0]?.lastSeq).toBe(41);
    });
    await s.show();
    expect(
      s.fetch.mock.calls.filter(([r]) => new URL(r.url).pathname.endsWith('/conversations')),
    ).toHaveLength(2);
  });
});

describe('F6 group events (TRD 7.8.6)', () => {
  const membersKey = queryKeys.groupMembers(ORG, CONVERSATION);
  const stale = (s: ReturnType<typeof setup>) => s.client.getQueryState(membersKey)?.isInvalidated;

  it('GRP-13: open details discard a pending member page on a newer change', async () => {
    const s = setup(40);
    await s.show();
    let release!: (value: number) => void;
    const read = vi
      .fn(() => Promise.resolve(4))
      .mockImplementationOnce(
        () =>
          new Promise<number>((resolve) => {
            release = resolve;
          }),
      );
    const stop = new QueryObserver(s.client, { queryKey: membersKey, queryFn: read }).subscribe(
      () => undefined,
    );
    s.dispatch(event(conversationUpdated(4)));
    await vi.waitFor(() => {
      expect(read).toHaveBeenCalledTimes(2);
    });
    release(3);
    await vi.waitFor(() => {
      expect(s.client.isFetching()).toBe(0);
    });
    expect(s.client.getQueryData(membersKey)).toBe(4);
    stop();
  });

  it('GRP-13: conversation.updated marks the member list stale and reloads the summary', async () => {
    const s = setup(40);
    await s.show();
    s.client.setQueryData(membersKey, { pages: [], pageParams: [] });
    s.dispatch(event(conversationUpdated(4)));
    await vi.waitFor(() => {
      expect(s.requests.some((u) => u.pathname.endsWith(`/conversations/${CONVERSATION}`))).toBe(
        true,
      );
    });
    expect(stale(s)).toBe(true);
  });

  it('GRP-12: a membership SYSTEM message marks members stale and reads its names once', async () => {
    const s = setup(40);
    await s.show();
    s.client.setQueryData(membersKey, { pages: [], pageParams: [] });
    s.messages.push(msg(41, { kind: 'SYSTEM', senderId: null, text: null }));
    s.dispatch(
      event(
        systemMessageCreated(41, {
          type: 'membersAdded',
          actorId: SENDER,
          userIds: [PEER],
          name: null,
        }),
      ),
    );
    await vi.waitFor(() => {
      expect(s.timeline()?.messages.at(-1)?.seq).toBe(41);
    });
    await vi.waitFor(() => {
      expect(s.client.isFetching() + s.client.isMutating()).toBe(0);
    });
    expect(stale(s)).toBe(true);
    const reads = s.historyRequests().map((u) => u.search);
    expect(reads).toEqual(['?limit=1&beforeSeq=42&afterSeq=40']); // one message, with its people
  });
});
