import { expect, it } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api';
import { installTimelineLru } from './lru';
it('TRD 7.4: keep twenty most recently used timelines', () => {
  const client = new QueryClient();
  const stop = installTimelineLru(client);
  for (let i = 0; i < 21; i++)
    client.setQueryData(queryKeys.timeline('o', String(i)), { pending: [] });
  expect(client.getQueryCache().getAll()).toHaveLength(20);
  expect(client.getQueryData(queryKeys.timeline('o', '0'))).toBeUndefined();
  stop();
  client.clear();
});

it('TRD 7.4: a failed send protects an inactive window from eviction', () => {
  const client = new QueryClient();
  const stop = installTimelineLru(client, 2);
  for (const id of ['a', 'b', 'c'])
    client.setQueryData(queryKeys.timeline('o', id), {
      pending: id === 'a' ? [{ state: 'failed' }] : [],
    });
  expect(client.getQueryData(queryKeys.timeline('o', 'a'))).toBeDefined();
  expect(client.getQueryData(queryKeys.timeline('o', 'b'))).toBeUndefined();
  stop();
  client.clear();
});
