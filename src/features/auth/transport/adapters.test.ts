import { it, expect, vi } from 'vitest';
import { oidcStateStore } from '@/shared/lib/storage';
import { AuthUnavailableError } from '../model/ports';
import { createWebLocks } from './web-locks';
import { toStateStore } from './oidc-state-store';
it('ID-02: stores and consumes OIDC state under the prefix', async () => {
  const store = toStateStore(oidcStateStore);
  await store.set('key', 'data');
  expect(await store.getAllKeys()).toContain('key');
  expect(await store.get('key')).toBe('data');
  expect(await store.remove('key')).toBe('data');
  expect(await store.get('key')).toBeNull();
});
it('ID-03: turns lock timeouts into temporary failures', async () => {
  vi.stubGlobal('navigator', {
    locks: { request: vi.fn().mockRejectedValue(new DOMException('', 'TimeoutError')) },
  });
  try {
    await expect(createWebLocks().withLock('lock', vi.fn())).rejects.toThrow(AuthUnavailableError);
  } finally {
    vi.unstubAllGlobals();
  }
});
