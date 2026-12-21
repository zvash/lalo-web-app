import { describe, expect, it, vi } from 'vitest';
import { queryKeys } from '@/shared/api';
import type { ConversationListState } from '@/features/conversations';
import type { TimelineWindow } from '@/features/timeline';
import { isOrgEvent, parseFrame, type OrgEvent } from '../model/events';
import {
  CONVERSATION,
  ORG,
  conversationCreatedDirect,
  conversationLeft,
  conversationJoined,
  conversationRead,
  membershipRemoved,
  messageCreated,
  messageUpdated,
} from '../model/frames.test-data';
import { createDispatcher } from './dispatch';
import { conversation, fakeBackend, meWith, msg } from './fake-backend.test-data';

const event = (frame: Record<string, unknown>): OrgEvent => {
  const parsed = parseFrame(JSON.stringify(frame));
  if (parsed.kind !== 'event' || !isOrgEvent(parsed.event)) throw new Error('fixture');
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
  const leaveOrganization = vi.fn();
  const leaveConversation = vi.fn();
  const dispatch = createDispatcher({
    api: backend.api,
    client: backend.client,
    leaveOrganization,
    leaveConversation,
    onError: (e: unknown) => {
      throw e;
    },
  });
  const timeline = () =>
    backend.client.getQueryData<TimelineWindow>(queryKeys.timeline(ORG, CONVERSATION));
  const list = () =>
    backend.client.getQueryData<ConversationListState>(queryKeys.conversations(ORG));
  return { ...backend, dispatch, leaveOrganization, leaveConversation, timeline, list };
}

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

  it('Q2 / FQA-08: message.updated before message.created ends with the newest version', async () => {
    const s = setup(40);
    await s.show();
    s.messages.push(msg(41, { version: 2, text: 'edited', editedAt: '2026-12-08T10:00:00Z' }));
    s.dispatch(event(messageUpdated(41, 2, 'edited')));
    await vi.waitFor(() => {
      expect(s.timeline()?.messages.at(-1)).toMatchObject({ seq: 41, version: 2, text: 'edited' });
    });
    s.dispatch(push(41)); // the late create, version 1
    await vi.waitFor(() => {
      expect(s.client.isFetching()).toBe(0);
    });
    expect(s.timeline()?.messages.at(-1)).toMatchObject({ seq: 41, version: 2, text: 'edited' });
    expect(seqs(s.timeline()).filter((x) => x === 41)).toHaveLength(1);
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
    expect(s.leaveOrganization).toHaveBeenCalledTimes(1);
    expect(s.leaveOrganization).toHaveBeenCalledWith(ORG, 'removed');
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
    s.client.setQueryData(queryKeys.me(), meWith('0193a2c4-0000-7000-8000-0000000000ff'));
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
      expect(s.requests.map((u) => u.pathname)).toEqual([`/v1/orgs/${ORG}/conversations/${other}`]);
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

  it('Q1: conversation.left removes the group and drops its late frames', async () => {
    const s = setup(40);
    await s.show();
    s.dispatch(event(conversationLeft('removed')));
    s.dispatch(push(41));
    expect(s.leaveConversation).toHaveBeenCalledWith(ORG, CONVERSATION);
    await vi.waitFor(() => {
      expect(s.client.isFetching()).toBe(0);
    });
    expect(seqs(s.timeline()).at(-1)).toBe(40);
  });
});
