import { QueryClient, InfiniteQueryObserver } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { createApiClient, forgetConversationHits } from '@/shared/api';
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

it('SRC-07: an answer from before the exit never arrives; a search on screen asks again', async () => {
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
  forgetConversationHits(client, 'o', 'gone');
  expect(signals[0]?.aborted).toBe(true);
  await vi.waitFor(() => {
    expect(
      observer.getCurrentResult().data && hitsOf(observer.getCurrentResult().data!),
    ).toMatchObject([{ messageId: '2' }]);
  });
  expect(signals).toHaveLength(2);
  stop();
});
