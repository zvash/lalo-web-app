import { expect, it, vi } from 'vitest';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { createApiClient, queryKeys } from '@/shared/api';
import { applyLiveMessage } from './live';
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
  const applied = applyLiveMessage(api, client, 'o', 'c', message(3)); // the page was read before message 3
  reply(Response.json(page(2, 1))); // newest first
  await applied;
  const window = client.getQueryData<TimelineWindow>(queryKeys.timeline('o', 'c'));
  expect(window?.messages.map((m) => m.seq)).toEqual([1, 2, 3]);
  expect(fetch).toHaveBeenCalledOnce(); // joined the running request
  unsubscribe();
});
