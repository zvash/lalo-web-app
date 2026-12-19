import { serializeTokenSet, type TokenSet, type TokenStorePort } from '@/features/auth';
import { StorageKeys } from '@/shared/lib/storage';
// memory-storage.ts — one shared "localStorage" for several fake tabs.
export function createStorageHub() {
  const data = new Map<string, string>();
  const tabs = new Set<(value: string | null) => void>();
  return {
    raw: (): string | null => data.get(StorageKeys.authTokenSet) ?? null,
    seed: (set: TokenSet): void => {
      data.set(StorageKeys.authTokenSet, serializeTokenSet(set));
    },
    /** A TokenStorePort for one tab. Writes notify the OTHER tabs, like the storage event. */
    tab(): TokenStorePort {
      const listeners = new Set<(value: string | null) => void>();
      const receive = (value: string | null): void => {
        // Browsers deliver the event later, as a separate task; a microtask is close enough here.
        queueMicrotask(() => {
          for (const listener of listeners) listener(value);
        });
      };
      const notifyOthers = (value: string | null): void => {
        for (const other of tabs) if (other !== receive) other(value);
      };
      tabs.add(receive);
      return {
        get: () => data.get(StorageKeys.authTokenSet) ?? null,
        set: (value) => {
          data.set(StorageKeys.authTokenSet, value);
          notifyOthers(value);
        },
        remove: () => {
          data.delete(StorageKeys.authTokenSet);
          notifyOthers(null);
        },
        watch: (listener) => {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
      };
    },
  };
}
