import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  forgetConversationHits,
  queryKeys,
  recheckMessageSearches,
  searchGate,
  writePeople,
  type Conversation,
} from '@/shared/api';
import { firstPage } from '@/features/conversations';
import en from '@/shared/i18n/locales/en.json';
import { withQuery } from '@/test/render-with-query';
import { MessageSearch } from './MessageSearch';

const ME = '00000000-0000-4000-8000-100000000004';
const INES = '00000000-0000-4000-8000-100000000005';
const GROUP = '0193a2c4-0000-7000-8000-00000000c004';
const DM = '0193a2c4-0000-7000-8000-00000000c003';

const conversation = (id: string, part: Partial<Conversation>): Conversation => ({
  id,
  kind: 'GROUP',
  name: null,
  createdAt: '2026-12-08T10:00:00Z',
  creatorId: null,
  memberCount: 2,
  otherUserId: null,
  otherUser: null,
  lastSeq: 1,
  lastMessageAt: null,
  lastReadSeq: 1,
  unreadCount: 0,
  lastMessage: null,
  ...part,
});
const hit = (messageId: string, conversationId: string, text = 'release plan') => ({
  messageId,
  conversationId,
  seq: 71,
  senderId: INES,
  createdAt: '2026-12-10T08:07:00Z',
  editedAt: null,
  snippet: [
    { text: text.slice(0, 7), match: true },
    { text: text.slice(7), match: false },
  ],
});
const answer = (items: unknown[], nextCursor: string | null = null) =>
  Response.json({
    items,
    nextCursor,
    people: [{ userId: INES, username: 'ines', nickname: null, status: 'ACTIVE' }],
  });

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  searchGate.clear();
  vi.useRealTimers();
});
const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

/** The fake server records each search; the test answers it with `sent[i].answer(...)`. */
function setup(address = '') {
  const sent: { params: Record<string, string>; answer: (response: Response) => void }[] = [];
  const { wrapper, queryClient } = withQuery(
    (request, init) =>
      new Promise((resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
        sent.push({
          params: Object.fromEntries(new URL(request.url).searchParams),
          answer: resolve,
        });
      }),
  );
  queryClient.setQueryData(
    queryKeys.conversations('o'),
    firstPage(
      {
        items: [
          conversation(GROUP, { name: 'تیم انتشار' }),
          conversation(DM, { kind: 'DIRECT', otherUserId: INES }),
        ],
        nextCursor: null,
      },
      0,
    ),
  );
  writePeople(queryClient, 'o', [
    { userId: INES, username: 'ines', nickname: null, status: 'ACTIVE' },
  ]);
  const router = createMemoryRouter(
    [
      {
        path: '/search',
        element: <MessageSearch workspaceId="o" meId={ME} timeZone="Asia/Tehran" />,
      },
    ],
    { initialEntries: [`/search${address}`] },
  );
  render(<RouterProvider router={router} />, { wrapper });
  return { router, sent, queryClient };
}
const field = (name: string) => screen.getByLabelText(name);
/** The status of the results; the "From" box has its own. */
const status = () =>
  within(screen.getByRole('region', { name: en.search.results })).getByRole('status');
const submit = () => {
  fireEvent.click(screen.getByRole('button', { name: en.search.submit }));
};

it('SRC-09: the query of flow F6 fills the filters, the address and the request', async () => {
  const { router, sent } = setup();
  expect(screen.getByText(en.search.start)).toBeVisible();
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: '"release plan" from:@ines after:2026-11-01' },
  });
  await settle(1_000);
  expect(sent).toHaveLength(0); // typing sends nothing
  submit();
  await settle();
  expect(router.state.location.search).toBe(`?q=%22release+plan%22&from=${INES}&after=2026-11-01`);
  expect(sent.map((s) => s.params)).toEqual([
    {
      q: '"release plan"',
      from: INES,
      after: '2026-10-31T20:30:00Z', // midnight in Tehran
      sort: 'relevance',
      limit: '20',
    },
  ]);
  expect(screen.getByRole('searchbox')).toHaveValue('"release plan"');
  expect(
    within(screen.getByRole('group', { name: en.search.from })).getByText('@ines'),
  ).toBeVisible();
  expect(field(en.search.after)).toHaveValue('2026-11-01');
});

it.each([
  [`in:${GROUP}`, { conversationId: GROUP }],
  [`with:${INES}`, { with: INES }],
])('SRC-03: the place %s becomes %j', async (value, params) => {
  const { sent } = setup('?q=plan');
  fireEvent.change(field(en.search.place), { target: { value } });
  submit();
  await settle();
  expect(sent.at(-1)?.params).toEqual({ q: 'plan', sort: 'relevance', limit: '20', ...params });
});

it('SRC-03: an empty search and dates in the wrong order show an error and send nothing', async () => {
  const { sent } = setup();
  submit();
  expect(screen.getByRole('searchbox')).toHaveAccessibleDescription(
    new RegExp(en.fields.q.NOT_BLANK),
  );
  expect(screen.getByRole('searchbox')).toHaveFocus();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'plan' } });
  fireEvent.change(field(en.search.after), { target: { value: '2026-12-01' } });
  fireEvent.change(field(en.search.before), { target: { value: '2026-12-01' } });
  submit();
  await settle();
  expect(field(en.search.before)).toHaveAccessibleDescription(en.fields.before.ORDER);
  expect(sent).toHaveLength(0);
});

it('SRC-03: filters alone are a search, newest first; there is no "Best match" to choose', async () => {
  const { router, sent } = setup(`?from=${INES}`);
  await settle();
  expect(sent[0]?.params).toEqual({ from: INES, sort: 'date', limit: '20' });
  expect(screen.queryByLabelText(en.search.sort)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: en.search.clear }));
  expect(router.state.location.search).toBe('');
  expect(screen.getByText(en.search.start)).toBeVisible();
});

it('SRC-05: a page without hits but with a cursor is not "nothing found"', async () => {
  const { sent } = setup('?q=plan');
  await settle();
  sent[0]?.answer(answer([], 'c1')); // the server took deleted messages out of the page
  await settle();
  expect(status()).toHaveTextContent(en.search.shown_zero);
  fireEvent.click(screen.getByRole('button', { name: en.search.showMore }));
  await settle();
  sent[1]?.answer(answer([]));
  await settle();
  expect(status()).toHaveTextContent(en.search.empty);
});

it('SRC-05: sort and pages; the old results stay until the new ones are here', async () => {
  const { router, sent } = setup('?q=plan');
  expect(status()).toHaveTextContent(en.search.searching);
  await settle();
  sent[0]?.answer(answer([hit('1', GROUP)], 'c1'));
  await settle();
  expect(status()).toHaveTextContent('1 message shown.');
  const link = screen.getByRole('link');
  expect(link).toHaveAttribute('href', `/o/o/c/${GROUP}?seq=71`);
  expect(link).toHaveTextContent('@ines in تیم انتشار December 10, 2026 at 11:37 AM');
  fireEvent.click(screen.getByRole('button', { name: en.search.showMore }));
  await settle();
  expect(sent[1]?.params).toMatchObject({ q: 'plan', cursor: 'c1' });
  sent[1]?.answer(answer([hit('1', GROUP), hit('2', DM)]));
  await settle();
  expect(screen.getAllByRole('link')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: en.search.showMore })).toBeNull();

  fireEvent.change(field(en.search.sort), { target: { value: 'date' } });
  await settle();
  expect(router.state.location.search).toBe('?q=plan&sort=date');
  expect(sent[2]?.params).toEqual({ q: 'plan', sort: 'date', limit: '20' }); // page 1 again
  expect(screen.getAllByRole('link')).toHaveLength(2);
  expect(screen.getByRole('region', { name: en.search.results })).toHaveAttribute(
    'aria-busy',
    'true',
  );
  sent[2]?.answer(answer([]));
  await settle();
  expect(screen.queryByRole('link')).toBeNull();
  expect(status()).toHaveTextContent(en.search.empty);
});

it('TRD 7.1: Back shows the search before, in the form too, from the cache', async () => {
  const { router, sent } = setup('?q=plan');
  await settle();
  sent[0]?.answer(answer([hit('1', GROUP)]));
  await settle();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'budget' } });
  submit();
  await settle();
  sent[1]?.answer(answer([]));
  await settle();
  await act(() => router.navigate(-1));
  expect(screen.getByRole('searchbox')).toHaveValue('plan');
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(sent).toHaveLength(2);
  submit(); // the same search again asks the server again
  await settle();
  expect(sent).toHaveLength(3);
});

it('SRC-07: the hits of a lost conversation leave the screen, also while they are only a placeholder', async () => {
  const { sent, queryClient } = setup('?q=plan');
  await settle();
  sent[0]?.answer(answer([hit('1', GROUP, 'release secret'), hit('2', DM)]));
  await settle();
  fireEvent.change(field(en.search.sort), { target: { value: 'date' } });
  await settle();
  expect(screen.getAllByRole('link')).toHaveLength(2); // placeholder: the answer to "date" is on its way
  act(() => {
    forgetConversationHits(queryClient, 'o', GROUP);
  });
  await settle();
  expect(document.body).not.toHaveTextContent('secret');
  expect(status()).toHaveTextContent(en.search.searching);
  expect(sent).toHaveLength(3); // the search on screen asks again
  sent[2]?.answer(answer([hit('2', DM)]));
  await settle();
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(status()).toHaveTextContent('1 message shown.');
});

it('SRC-07: when asking again after a reconnect fails, the old hits go and "Try again" brings the answer', async () => {
  const { sent, queryClient } = setup('?q=plan');
  await settle();
  sent[0]?.answer(answer([hit('1', GROUP, 'release secret')]));
  await settle();
  expect(screen.getAllByRole('link')).toHaveLength(1);
  act(() => {
    recheckMessageSearches(queryClient);
  });
  await settle();
  sent[1]?.answer(
    new Response('{"code":"SEARCH_UNAVAILABLE"}', {
      status: 503,
      headers: { 'Content-Type': 'application/problem+json' },
    }),
  );
  await settle();
  expect(screen.getByRole('alert')).toHaveTextContent(en.errors.SEARCH_UNAVAILABLE);
  expect(document.body).not.toHaveTextContent('secret');
  fireEvent.click(screen.getByRole('button', { name: en.common.retry }));
  await settle();
  sent[2]?.answer(answer([hit('2', DM)]));
  await settle();
  expect(screen.getAllByRole('link')).toHaveLength(1);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('TRD 7.9: a 429 shows the wait and then searches again by itself', async () => {
  const { sent } = setup('?q=plan');
  await settle();
  sent[0]?.answer(
    new Response('{"code":"RATE_LIMITED"}', {
      status: 429,
      headers: { 'Content-Type': 'application/problem+json', 'Retry-After': '7' },
    }),
  );
  await settle();
  expect(screen.getByRole('alert')).toBeVisible(); // retries are off in this test client
  fireEvent.click(screen.getByRole('button', { name: en.common.retry }));
  await settle();
  expect(status()).toHaveTextContent(en.search.paused.replace('{{productName}}', 'Zebra'));
  expect(screen.getByText('7 s')).toBeVisible();
  expect(sent).toHaveLength(1);
  await settle(7_000);
  expect(sent).toHaveLength(2);
  sent[1]?.answer(answer([hit('1', GROUP)]));
  await settle();
  expect(screen.getAllByRole('link')).toHaveLength(1);
});
