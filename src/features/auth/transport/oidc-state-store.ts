import type { StateStore } from 'oidc-client-ts';
import type { PrefixedStore } from '@/shared/lib/storage';
export function toStateStore(store: PrefixedStore): StateStore {
  return {
    set: (key, value) => {
      store.set(key, value);
      return Promise.resolve();
    },
    get: (key) => Promise.resolve(store.get(key)),
    remove: (key) => {
      const value = store.get(key);
      store.remove(key);
      return Promise.resolve(value);
    },
    getAllKeys: () => Promise.resolve(store.names()), // clearStaleState() removes entries older than 15 min
  };
}
