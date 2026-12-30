import { it, expect, vi } from 'vitest';
import { removeRetiredKeys, localStore, StorageKeys, oidcStateStore } from './storage';

it('ID-04: watches only the shared key and clear events until unsubscribe', () => {
  const changed = vi.fn();
  const stop = localStore.watch(StorageKeys.authTokenSet, changed);
  function send(key: string | null, storageArea = globalThis.localStorage) {
    window.dispatchEvent(new StorageEvent('storage', { storageArea, key, newValue: 'changed' }));
  }
  send('unrelated');
  send(StorageKeys.authTokenSet, globalThis.sessionStorage);
  send(StorageKeys.authTokenSet);
  send(null);
  stop();
  send(StorageKeys.authTokenSet);
  expect(changed.mock.calls).toEqual([['changed'], [null]]);
});

it('ID-02: limits library operations to the OIDC prefix', () => {
  localStore.set(StorageKeys.authTokenSet, 'fa');
  oidcStateStore.set('test', 'value');
  expect(oidcStateStore.names()).toEqual(['test']);
  expect(oidcStateStore.get('test')).toBe('value');
  oidcStateStore.remove('test');
  expect(oidcStateStore.names()).toEqual([]);
  expect(localStore.get(StorageKeys.authTokenSet)).toBe('fa');
  localStore.remove(StorageKeys.authTokenSet);
});

it('Q1: a stored comms.ui.locale is removed at start', () => {
  globalThis.localStorage.setItem('comms.ui.locale', 'fa');
  removeRetiredKeys();
  expect(globalThis.localStorage.getItem('comms.ui.locale')).toBeNull();
});

it('Q1: blocked storage does not prevent startup', () => {
  const blocked = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new Error('Blocked');
  });
  expect(removeRetiredKeys).not.toThrow();
  blocked.mockRestore();
});
