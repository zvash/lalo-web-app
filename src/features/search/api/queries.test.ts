import { QueryClient, InfiniteQueryObserver } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { createApiClient, forgetConversationHits, recheckMessageSearches } from '@/shared/api';
import { hitsOf } from '../model/results';
import { messageSearchQuery } from './queries';

const hit = (messageId: string, conversationId: string) => ({
  messageId,
  conversationId,
  seq: 1,
  senderId: 's',
  createdAt: '2026-12-10T08:00:00Z',
  editedAt: null,
  snippet: [{ text: 'plan', match: true }],
});
const page = (...items: ReturnType<typeof hit>[]) => ({ items, nextCursor: null, people: [] });

it.each([
  [
    'the exit',
    (client: QueryClient) => {
      forgetConversationHits(client, 'o', 'gone');
    },
  ],
  ['the reconnect', recheckMessageSearches],
])(
  'SRC-07: an answer from before %s never arrives; a search on screen asks again',
  async (_, forget) => {
    const client = new QueryClient();
    const signals: AbortSignal[] = [];
    const answers = [page(hit('1', 'gone')), page(hit('2', 'kept'))];
    const api = createApiClient({
      baseUrl: '/',
      fetch: (request, init) =>
        new Promise((resolve, reject) => {
          const signal = init?.signal ?? request.signal;
          signals.push(signal);
          signal.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
          const answer = answers[signals.length - 1];
          // The first answer would come after the exit; the second one comes at once.
          setTimeout(
            () => {
              resolve(Response.json(answer));
            },
            signals.length === 1 ? 50 : 0,
          );
        }),
    });
    const observer = new InfiniteQueryObserver(
      client,
      messageSearchQuery(api, 'o', { q: 'plan', sort: 'relevance' }),
    );
    const stop = observer.subscribe(() => undefined);
    await vi.waitFor(() => {
      expect(signals).toHaveLength(1);
    });
    forget(client);
    expect(signals[0]?.aborted).toBe(true);
    await vi.waitFor(() => {
      expect(
        observer.getCurrentResult().data && hitsOf(observer.getCurrentResult().data!),
      ).toMatchObject([{ messageId: '2' }]);
    });
    expect(signals).toHaveLength(2);
    stop();
  },
);

it('SRC-07: an exit while "Show more" is on its way aborts it and reads the search again without the lost hits', async () => {
  const client = new QueryClient();
  const sent: { cursor: string | null; signal: AbortSignal; answer: (body: unknown) => void }[] =
    [];
  const api = createApiClient({
    baseUrl: '/',
    fetch: (request, init) =>
      new Promise((resolve, reject) => {
        const signal = init?.signal ?? request.signal;
        signal.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
        sent.push({
          cursor: new URL(request.url).searchParams.get('cursor'),
          signal,
          answer: (body) => {
            resolve(Response.json(body));
          },
        });
      }),
  });
  const observer = new InfiniteQueryObserver(
    client,
    messageSearchQuery(api, 'o', { q: 'plan', sort: 'relevance' }),
  );
  const stop = observer.subscribe(() => undefined);
  const ids = () => {
    const { data } = observer.getCurrentResult();
    return data === undefined ? null : hitsOf(data).map((h) => h.messageId);
  };
  await vi.waitFor(() => {
    expect(sent).toHaveLength(1);
  });
  sent[0]?.answer({ ...page(hit('1', 'gone'), hit('2', 'kept')), nextCursor: 'c' });
  await vi.waitFor(() => {
    expect(ids()).toEqual(['1', '2']);
  });
  void observer.fetchNextPage();
  await vi.waitFor(() => {
    expect(sent).toHaveLength(2);
  });
  forgetConversationHits(client, 'o', 'gone');
  expect(ids()).toEqual(['2']);
  expect(sent[1]?.signal.aborted).toBe(true);
  await vi.waitFor(() => {
    expect(sent.map((s) => s.cursor)).toEqual([null, 'c', null]);
  });
  sent[2]?.answer(page(hit('2', 'kept')));
  await vi.waitFor(() => {
    expect(observer.getCurrentResult().isFetching).toBe(false);
  });
  expect(ids()).toEqual(['2']);
  stop();
});
