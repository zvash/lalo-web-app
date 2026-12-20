import { QueryClient, InfiniteQueryObserver } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { createApiClient, peopleQuery } from '@/shared/api';
import { membersQuery } from './queries';
it('ORG-07: member pages use the cursor, filter, limit and update names', async () => {
  const client = new QueryClient();
  const params: URLSearchParams[] = [];
  const api = createApiClient({
    baseUrl: 'http://localhost',
    fetch: (req) => {
      params.push(new URL(req.url).searchParams);
      return Promise.resolve(
        Response.json({
          items: [{ userId: 'A', username: 'ali', nickname: null }],
          nextCursor: params.length === 1 ? 'next' : null,
        }),
      );
    },
  });
  const opts = membersQuery(api, 'o', { status: 'ACTIVE' });
  await client.infiniteQuery(opts);
  const observer = new InfiniteQueryObserver(client, opts);
  expect((await observer.fetchNextPage()).hasNextPage).toBe(false);
  expect(params.map((q) => q.get('cursor'))).toEqual([null, 'next']);
  expect(params[1]?.get('status')).toBe('ACTIVE');
  expect(params[1]?.get('limit')).toBe('50');
  expect((await client.query(peopleQuery('o'))).a?.username).toBe('ali');
  await client.infiniteQuery(membersQuery(api, 'o', {}));
  expect(params[2]?.has('status')).toBe(false);
});
