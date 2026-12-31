import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { QueryClient } from '@tanstack/react-query';
import {
  createApiClient,
  queryKeys,
  writePeople,
  type Conversation,
  type Message,
} from '@/shared/api';
import { ConversationList, firstPage } from '@/features/conversations';
import { ConversationTimeline } from '@/features/timeline';
import { renderProbe } from '@/shared/ui';
import { installFakeLayout } from '@/test/fake-layout';
import { withQuery } from '@/test/render-with-query';
import { createDispatcher } from '../api/dispatch';
import { isWorkspaceEvent, parseFrame } from '../model/events';
import { meWith } from '../api/fake-backend.test-data';

/**
 * TRD 8.7 for F5: one pushed event re-renders only the affected row and list item. The event goes through the real
 * parser and dispatcher (not a direct reducer call, as in the F4 test).
 */
const ORG = '0193a2c4-0000-7000-8000-00000000a001';
const A = '0193a2c4-0000-7000-8000-00000000c00a';
const B = '0193a2c4-0000-7000-8000-00000000c00b';
const ME = '00000000-0000-4000-8000-100000000004';
const peer = (c: string) => `00000000-0000-4000-8000-${c.slice(-12)}`;
const messageOf = (c: string, seq: number): Message => ({
  id: `${c.slice(0, 24)}${seq.toString(16).padStart(12, '0')}`,
  seq,
  version: 1,
  kind: 'USER',
  senderId: peer(c),
  clientMessageId: null,
  text: `text ${String(seq)}`,
  createdAt: `2026-12-08T09:${String(seq).padStart(2, '0')}:00Z`,
  editedAt: null,
  deletedAt: null,
  system: null,
});
const page = (c: string) => ({
  items: Array.from({ length: 20 }, (_, i) => messageOf(c, 20 - i)),
  people: [],
  hasMore: false,
});
const serve = (request: Request) =>
  Promise.resolve(Response.json(page(request.url.includes(`/${A}/`) ? A : B)));

function seed(client: QueryClient) {
  const items = [A, B].map((id): Conversation => ({
    id,
    kind: 'DIRECT',
    name: null,
    createdAt: '2026-01-01T00:00:00Z',
    memberCount: 2,
    creatorId: null,
    otherUserId: peer(id),
    otherUser: null,
    lastMessage: null,
    lastMessageAt: null,
    lastSeq: 20,
    lastReadSeq: 20,
    unreadCount: 0,
  }));
  client.setQueryData(queryKeys.workspaces(), meWith(ORG));
  client.setQueryData(
    queryKeys.conversations(ORG),
    firstPage({ items, nextCursor: null }, Date.now()),
  );
  writePeople(
    client,
    ORG,
    [A, B].map((id) => ({
      userId: peer(id),
      username: `p${id.slice(-1)}`,
      nickname: null,
      status: 'ACTIVE',
    })),
  );
}
const frame = (type: string, conversationId: string, data: Record<string, unknown>) => {
  const parsed = parseFrame(
    JSON.stringify({
      type,
      eventId: crypto.randomUUID(),
      workspaceId: ORG,
      occurredAt: '2026-12-08T10:00:00Z',
      data: { conversationId, ...data },
    }),
  );
  if (parsed.kind !== 'event' || !isWorkspaceEvent(parsed.event)) throw new Error('fixture');
  return parsed.event;
};

afterEach(() => {
  renderProbe.take();
});

async function setup(open: string) {
  installFakeLayout();
  const { queryClient, wrapper } = withQuery(serve);
  seed(queryClient);
  render(
    <MemoryRouter initialEntries={[`/w/${ORG}/c/${open}`]}>
      <ConversationList workspaceId={ORG} meId={ME} />
      <ConversationTimeline
        workspaceId={ORG}
        conversationId={open}
        meId={ME}
        timeZone="UTC"
        label="Messages"
        jumpSeq={null}
        unreadAfterSeq={null}
        onLatest={vi.fn()}
        onReadableChange={vi.fn()}
        onSendAction={vi.fn()}
        onEdit={vi.fn()}
        editingId={null}
      />
    </MemoryRouter>,
    { wrapper },
  );
  await waitFor(() => {
    expect(queryClient.isFetching()).toBe(0);
  });
  const dispatch = createDispatcher({
    api: createApiClient({ baseUrl: '/', fetch: serve }),
    client: queryClient,
    leaveWorkspace: vi.fn(),
    leaveConversation: vi.fn(),
    onError: (error: unknown) => {
      throw error;
    },
  });
  renderProbe.take(); // forget the first renders
  return { queryClient, dispatch };
}

it('TRD 8.7: message.created in A (B is open) re-renders only A’s list item', async () => {
  const { dispatch } = await setup(B);
  const m = messageOf(A, 21);
  dispatch(
    frame('message.created', A, {
      message: { ...m, previousSeq: 20, clientMessageId: undefined, system: undefined },
    }),
  );
  await screen.findByText('1 unread message'); // A's badge: the event has been rendered
  expect(renderProbe.take()).toEqual([`conversation:${A}`]);
});

it('TRD 8.7: message.updated in the open conversation re-renders only that row', async () => {
  const { dispatch } = await setup(A);
  const m = messageOf(A, 20);
  dispatch(
    frame('message.updated', A, {
      message: {
        id: m.id,
        seq: 20,
        version: 2,
        text: 'changed text',
        editedAt: '2026-12-08T10:00:00Z',
      },
    }),
  );
  await screen.findByText('changed text');
  expect(renderProbe.take()).toEqual([`message:${m.id}`]);
});

it('TRD 8.7: conversation.read re-renders only that list item', async () => {
  const { dispatch, queryClient } = await setup(B);
  queryClient.setQueryData(
    queryKeys.conversations(ORG),
    (s: ReturnType<typeof firstPage> | undefined) =>
      s === undefined
        ? s
        : {
            ...s,
            items: s.items.map((c) => (c.id === A ? { ...c, lastReadSeq: 15, unreadCount: 5 } : c)),
          },
  );
  await screen.findByText('5 unread messages');
  renderProbe.take();
  dispatch(frame('conversation.read', A, { lastReadSeq: 20 }));
  await waitFor(() => {
    expect(screen.queryByText('5 unread messages')).toBeNull();
  });
  expect(renderProbe.take()).toEqual([`conversation:${A}`]);
});
