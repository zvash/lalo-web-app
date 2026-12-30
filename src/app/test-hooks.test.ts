import { it, expect } from 'vitest';
import { queryKeys } from '@/shared/api';
import { createQueryClient } from './query-client';
import { installTestHooks } from './test-hooks';

it('TRD 9.5: exposes only copies of query keys', () => {
  const client = createQueryClient();
  const key = queryKeys.members('a', { page: 1 });
  client.setQueryData(key, { name: 'Test' });
  try {
    installTestHooks(client);
    expect(Object.keys(window.__appTest__ ?? {})).toEqual(['queryKeys']);
    const keys = window.__appTest__?.queryKeys();
    expect(keys).toEqual([key]);
    expect(keys?.[0]).not.toBe(key);
    expect(keys?.[0]?.[3]).not.toBe(key[3]);
  } finally {
    delete window.__appTest__;
  }
});
