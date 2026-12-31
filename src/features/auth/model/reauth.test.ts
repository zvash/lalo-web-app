import { it, expect, beforeEach } from 'vitest';
import { StorageKeys, type KeyValueStore } from '@/shared/lib/storage';
import { saveReauth, takeReauth, REAUTH_TTL_MS } from './reauth';
const map = new Map<string, string>();
const store: KeyValueStore = {
  get: (key) => map.get(key) ?? null,
  set(k, v) {
    map.set(k, v);
  },
  remove(k) {
    map.delete(k);
  },
};
const draft = { workspaceId: '1', conversationId: '2', text: 'draft' };
beforeEach(() => {
  saveReauth(store, { now: 0, userId: 'a', returnTo: '/w/1', draft });
});
it('ID-03: restores the same user once within ten minutes', () => {
  expect(takeReauth(store, 1, 'a')).toEqual({ draft, returnTo: '/w/1' });
  expect(takeReauth(store, 2, 'a')).toBeNull();
});
it('ID-03: deletes the record for another user', () => {
  expect(takeReauth(store, 1, 'b')).toBeNull();
  expect(map.size).toBe(0);
});
it('ID-03: expires after ten minutes', () => {
  expect(takeReauth(store, REAUTH_TTL_MS, 'a')).toBeNull();
});
it('ID-03: deletes damaged records', () => {
  store.set(StorageKeys.reauth, '{');
  expect(takeReauth(store, 1, 'a')).toBeNull();
  expect(map.size).toBe(0);
});
it('ID-03: checks the stored path again', () => {
  store.set(
    StorageKeys.reauth,
    JSON.stringify({ v: 1, savedAt: 0, userId: 'a', draft, returnTo: '//example.org' }),
  );
  expect(takeReauth(store, 1, 'a')?.returnTo).toBe('/');
});
