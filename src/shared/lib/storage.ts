/**
 * The only module that touches Web Storage (ESLint enforces this).
 *
 * Every key is listed here, so the storage inventory in TRD section 10.7 stays complete.
 * Never store message text, names, email addresses or tokens under a new key without a
 * TRD change. Authentication tokens are stored by the auth feature through this module.
 */
export const StorageKeys = {
  /** UI language chosen by the user before or without a profile (for example "fa"). */
  uiLocale: 'lalo.ui.locale',
  /** Invitation token from the link fragment. Session storage, 30 minutes (TRD 10.5). */
  pendingInvite: 'lalo.invite.pending',
} as const;

export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];

export interface KeyValueStore {
  get(key: StorageKey): string | null;
  set(key: StorageKey, value: string): void;
  remove(key: StorageKey): void;
}

function createStore(resolve: () => Storage | undefined): KeyValueStore {
  // Storage can throw (private mode, quota, disabled cookies). A failure must never break the app.
  const storage = (): Storage | undefined => {
    try {
      return resolve();
    } catch {
      return undefined;
    }
  };
  return {
    get(key) {
      try {
        return storage()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        storage()?.setItem(key, value);
      } catch {
        // Ignore: the value is a convenience, not a source of truth.
      }
    },
    remove(key) {
      try {
        storage()?.removeItem(key);
      } catch {
        // Ignore.
      }
    },
  };
}

export const localStore: KeyValueStore = createStore(() => globalThis.localStorage);
export const sessionStore: KeyValueStore = createStore(() => globalThis.sessionStorage);
