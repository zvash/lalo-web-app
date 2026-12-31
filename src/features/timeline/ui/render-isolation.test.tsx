import { it, expect, afterEach, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ComponentType, ReactNode } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { type Conversation, type Message, queryKeys, writePeople } from '@/shared/api';
import {
  ConversationList,
  type ConversationListState,
  applyMessageCreated,
  firstPage,
} from '@/features/conversations';
import { renderProbe } from '@/shared/ui';
import { installFakeLayout } from '@/test/fake-layout';
import { withQuery } from '@/test/render-with-query';
import { ConversationTimeline } from './ConversationTimeline';
import {
  type TimelineWindow,
  applyMessageCreated as applyMessageCreatedToWindow,
  openWindow,
} from '../model/timeline-window';
import { message } from '../model/fixtures.test-data';
import { MessageRow } from './MessageRow';
import { createRowBuilder } from '../model/timeline-rows';

const ORG = 'org',
  ME = 'me',
  A = 'a',
  B = 'b',
  PEER_A = 'peer-a';
const noop = () => undefined;
function messageOf(id: string, seq: number, senderId: string): Message {
  return { ...message(seq), id: id + String(seq), senderId };
}
const page = (id: string) => ({
  items: Array.from({ length: 20 }, (_, i) => messageOf(id, i + 1, 'peer-' + id)),
  people: [],
  hasMore: false,
});
const serveNewestPages = (request: Request) =>
  Promise.resolve(Response.json(page(request.url.includes('/a/') ? A : B)));
function seed(client: QueryClient) {
  const items = [A, B].map((id): Conversation => ({
    id,
    kind: 'DIRECT',
    name: null,
    createdAt: '2026-01-01T00:00:00Z',
    memberCount: 2,
    creatorId: null,
    otherUserId: 'peer-' + id,
    otherUser: null,
    lastMessage: null,
    lastMessageAt: null,
    lastSeq: 20,
    lastReadSeq: 20,
    unreadCount: 0,
  }));
  client.setQueryData(
    queryKeys.conversations(ORG),
    firstPage({ items, nextCursor: null }, Date.now()),
  );
  for (const id of [A, B]) client.setQueryData(queryKeys.timeline(ORG, id), openWindow(page(id)));
  writePeople(
    client,
    ORG,
    [A, B].map((id) => ({
      userId: 'peer-' + id,
      username: 'peer' + id,
      nickname: null,
      status: 'ACTIVE',
    })),
  );
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  renderProbe.take();
});

function renderSidebarAndTimeline(wrapper: ComponentType<{ children: ReactNode }>, open: string) {
  return render(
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
        onLatest={noop}
        onReadableChange={noop}
        onSendAction={noop}
        onEdit={noop}
        editingId={null}
      />
    </MemoryRouter>,
    { wrapper },
  );
}

function deliver(client: QueryClient, conversationId: string, message: Message) {
  act(() => {
    client.setQueryData<ConversationListState>(queryKeys.conversations(ORG), (s) =>
      s === undefined ? s : applyMessageCreated(s, conversationId, message, ME),
    );
    client.setQueryData<TimelineWindow>(queryKeys.timeline(ORG, conversationId), (w) =>
      w === undefined ? w : applyMessageCreatedToWindow(w, message).window,
    );
  });
}

it('TRD 8.7: a new message in A re-renders A’s list item and no row of B', async () => {
  installFakeLayout();
  const { queryClient, wrapper } = withQuery(serveNewestPages); // answers the refetch-on-open with the seeded pages
  seed(queryClient); // list with A and B, both timelines with 20 messages, the people entry
  renderSidebarAndTimeline(wrapper, B);
  await waitFor(() => {
    expect(queryClient.isFetching()).toBe(0);
  });
  renderProbe.take(); // forget the first renders
  deliver(queryClient, A, messageOf(A, 21, PEER_A));
  await waitFor(() => {
    expect(queryClient.isFetching()).toBe(0);
  });
  expect(renderProbe.take()).toEqual([`conversation:${A}`]);
});

it('TRD 8.7: in the open conversation only the new row and its list item render', async () => {
  installFakeLayout();
  const { queryClient, wrapper } = withQuery(serveNewestPages);
  seed(queryClient);
  renderSidebarAndTimeline(wrapper, A);
  await waitFor(() => {
    expect(queryClient.isFetching()).toBe(0);
  });
  renderProbe.take();
  const message = messageOf(A, 21, PEER_A);
  deliver(queryClient, A, message);
  await waitFor(() => {
    expect(queryClient.isFetching()).toBe(0);
  });
  expect(renderProbe.take().sort()).toEqual([`conversation:${A}`, `message:${message.id}`].sort());
});

it('E8: the probe sees a forced re-render', () => {
  const { wrapper } = withQuery(serveNewestPages);
  const row = createRowBuilder()(openWindow(page(A)), {
    meId: ME,
    dayKey: String,
    dayLabel: String,
    unreadAfterSeq: null,
  }).find((r) => r.kind === 'message');
  if (!row) throw new Error('Missing fixture');
  const show = () => (
    <MessageRow
      row={{ ...row }}
      workspaceId={ORG}
      meId={ME}
      formatTime={String}
      highlighted={false}
      onAction={noop}
    />
  );
  const view = render(show(), { wrapper });
  renderProbe.take();
  view.rerender(show());
  expect(renderProbe.take()).toEqual(['message:' + row.key]);
});
