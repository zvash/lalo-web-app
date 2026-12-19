import { it, expect, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { createApiClient } from '@/shared/api';
import { meQuery } from './queries';
it('USR-01: meQuery uses the me key and returns the cached profile', async () => {
  const fetch = vi.fn(() => Promise.resolve(Response.json({ displayName: 'Test' })));
  const api = createApiClient({ baseUrl: '/', fetch });
  const client = new QueryClient();
  expect(meQuery(api).queryKey).toEqual(['me']);
  expect((await client.query(meQuery(api))).displayName).toBe('Test');
  await client.query(meQuery(api));
  expect(fetch).toHaveBeenCalledOnce();
  client.clear();
});
