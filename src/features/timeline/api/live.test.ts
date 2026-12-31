import { expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { createApiClient, queryKeys, type Message, type People } from '@/shared/api';
import { applyLiveMessage, catchUpTimeline, repairNames } from './live';
import { timelineQuery } from './queries';
import { message, page } from '../model/fixtures.test-data';
import type { TimelineWindow } from '../model/timeline-window';

it('FQA-08: a message that arrives while the first page loads waits for that page and is not lost', async () => {
  let reply!: (response: Response) => void;
  const fetch = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        reply = resolve;
      }),
  );
  const api = createApiClient({ baseUrl: '/', fetch });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const unsubscribe = new QueryObserver(client, timelineQuery(api, 'o', 'c')).subscribe(
    () => undefined,
  );
  await vi.waitFor(() => {
    expect(fetch).toHaveBeenCalledOnce();
  });
  const applied = applyLiveMessage(api, client, 'o', 'c', message(3), 2); // the page was read before message 3
  reply(Response.json(page(2, 1))); // newest first
  await applied;
  const window = client.getQueryData<TimelineWindow>(queryKeys.timeline('o', 'c'));
  expect(window?.messages.map((m) => m.seq)).toEqual([1, 2, 3]);
  expect(fetch).toHaveBeenCalledOnce(); // joined the running request
  unsubscribe();
});

/** A timeline on screen (an observer) at the live end with messages 1–2; `respond` answers every request. */
async function onScreenTimeline(respond: (url: URL) => Response) {
  const urls: URL[] = [];
  const fetch = vi.fn((request: Request) => {
    const url = new URL(request.url);
    urls.push(url);
    return Promise.resolve(urls.length === 1 ? Response.json(page(2, 1)) : respond(url));
  });
  const api = createApiClient({ baseUrl: '/', fetch });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const unsubscribe = new QueryObserver(client, timelineQuery(api, 'o', 'c')).subscribe(
    () => undefined,
  );
  await vi.waitFor(() => {
    expect(client.getQueryData(queryKeys.timeline('o', 'c'))).toBeDefined();
  });
  return { api, client, urls, unsubscribe };
}
const seqs = (client: QueryClient) =>
  client.getQueryData<TimelineWindow>(queryKeys.timeline('o', 'c'))?.messages.map((m) => m.seq);

it('GRP-05: after my own change the open timeline catches up to the answer’s seq at once', async () => {
  const { api, client, urls, unsubscribe } = await onScreenTimeline(() =>
    Response.json({ items: [message(3)], people: [], hasMore: false }),
  );
  await catchUpTimeline(api, client, 'o', 'c', 3);
  expect(seqs(client)).toEqual([1, 2, 3]);
  expect(urls[1]?.searchParams.get('afterSeq')).toBe('2');
  expect(urls[1]?.searchParams.get('beforeSeq')).toBe('4');
  await catchUpTimeline(api, client, 'o', 'c', 3); // already there: no request
  expect(urls).toHaveLength(2);
  unsubscribe();
});

it('GRP-12: a pushed message that names an unknown person reads that one message for its names', async () => {
  const system: Message = {
    ...message(3),
    kind: 'SYSTEM',
    senderId: null,
    text: null,
    system: { type: 'membersAdded', actorId: 'sara', userIds: ['ahmed'], name: null },
  };
  const { api, client, urls, unsubscribe } = await onScreenTimeline(() =>
    Response.json({
      items: [system],
      hasMore: false,
      people: [
        { userId: 'sara', username: 'sara', nickname: 'Sara', status: 'ACTIVE' },
        { userId: 'ahmed', username: 'ahmed', nickname: 'احمد', status: 'ACTIVE' },
      ],
    }),
  );
  await repairNames(api, client, 'o', 'c', system);
  expect(urls[1]?.searchParams.get('afterSeq')).toBe('2');
  expect(urls[1]?.searchParams.get('beforeSeq')).toBe('4');
  expect(urls[1]?.searchParams.get('limit')).toBe('1');
  expect(client.getQueryData<People>(queryKeys.people('o'))?.ahmed?.nickname).toBe('احمد');
  await repairNames(api, client, 'o', 'c', system); // known now: no second request
  expect(urls).toHaveLength(2);
  unsubscribe();
});
