import { it, expect, vi } from 'vitest';
import { localStore, StorageKeys, oidcStateStore } from './storage';

it('ID-04: watches only the shared key and clear events until unsubscribe', () => {
  const changed = vi.fn();
  const stop = localStore.watch(StorageKeys.authTokenSet, changed);
  function send(key: string | null, storageArea = globalThis.localStorage) {
    window.dispatchEvent(new StorageEvent('storage', { storageArea, key, newValue: 'changed' }));
  }
  send(StorageKeys.uiLocale);
  send(StorageKeys.authTokenSet, globalThis.sessionStorage);
  send(StorageKeys.authTokenSet);
  send(null);
  stop();
  send(StorageKeys.authTokenSet);
  expect(changed.mock.calls).toEqual([['changed'], [null]]);
});

it('ID-02: limits library operations to the OIDC prefix', () => {
  localStore.set(StorageKeys.uiLocale, 'fa');
  oidcStateStore.set('test', 'value');
  expect(oidcStateStore.names()).toEqual(['test']);
  expect(oidcStateStore.get('test')).toBe('value');
  oidcStateStore.remove('test');
  expect(oidcStateStore.names()).toEqual([]);
  expect(localStore.get(StorageKeys.uiLocale)).toBe('fa');
  localStore.remove(StorageKeys.uiLocale);
});
