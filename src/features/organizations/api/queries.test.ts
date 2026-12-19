import { InfiniteQueryObserver, QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { createApiClient } from '@/shared/api';
import { orgQuery, orgsQuery } from './queries';

it('USR-04: orgsQuery follows the cursor and stops at null', async () => {
  const urls: URL[] = [];
  const api = createApiClient({
    baseUrl: 'http://localhost',
    fetch: (request) => {
      urls.push(new URL(request.url));
      return Promise.resolve(
        Response.json({ items: [], nextCursor: urls.length === 1 ? 'c1' : null }),
      );
    },
  });
  const client = new QueryClient();
  const options = orgsQuery(api);
  await client.infiniteQuery(options);
  const observer = new InfiniteQueryObserver(client, options);
  expect(observer.getCurrentResult().hasNextPage).toBe(true);
  const result = await observer.fetchNextPage();
  expect(result.hasNextPage).toBe(false);
  expect(result.data?.pages).toHaveLength(2);
  expect(urls.map((url) => url.searchParams.get('cursor'))).toEqual([null, 'c1']);
  expect(urls.map((url) => url.searchParams.get('limit'))).toEqual(['50', '50']);
  client.clear();
});
it('USR-04: orgQuery uses the organization key', () => {
  expect(orgQuery(createApiClient({ baseUrl: '/' }), 'a').queryKey).toEqual(['org', 'a']);
});
