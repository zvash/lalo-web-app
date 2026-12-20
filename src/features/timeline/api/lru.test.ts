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
