/**
 * The only module that touches Web Storage (ESLint enforces this).
 *
 * Every key is listed here, so the storage inventory in TRD section 10.7 stays complete.
 * Never store message text, names, email addresses or tokens under a new key without a
 * TRD change. Authentication tokens are stored by the auth feature through this module.
 */
export const StorageKeys = {
  /** { userId, workspaceId } of the last opened organization (TRD 10.7, F2 Q4). IDs only. */
  lastWorkspace: 'comms.ui.lastWorkspace.v1',
  pendingInvite: 'comms.invite.pending',
  /** OIDC token set shared by all tabs (TRD 7.2.3, 10.7). Only features/auth reads or writes it. */
  authTokenSet: 'comms.auth.v1',
  /** Return path and composer draft after a forced re-sign-in. Session storage, 10 minutes (TRD 7.2.5). */
  reauth: 'comms.reauth.v1',
} as const;

/** Prefixes for keys that a library names itself (TRD 10.7). */
export const StoragePrefixes = {
  /** oidc-client-ts sign-in state: PKCE verifier and state id; removed after the callback. */
  oidcState: 'oidc.',
} as const;
export type StoragePrefix = (typeof StoragePrefixes)[keyof typeof StoragePrefixes];

/** A store that also reports changes that OTHER tabs make (the browser's `storage` event). */
export interface SharedKeyValueStore extends KeyValueStore {
  watch(key: StorageKey, listener: (newValue: string | null) => void): () => void;
}

/** Keys under one prefix, for a library that creates its own key names. */
export interface PrefixedStore {
  get(name: string): string | null;
  set(name: string, value: string): void;
  remove(name: string): void;
  names(): string[];
}

function rawStore(resolve: () => Storage | undefined) {
  const storage = (): Storage | undefined => {
    try {
      return resolve();
    } catch {
      return undefined; // private mode, disabled site data: never break the app
    }
  };
  return {
    storage,
    get(key: string): string | null {
      try {
        return storage()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    set(key: string, value: string): void {
      try {
        storage()?.setItem(key, value);
      } catch {
        // Quota or disabled storage. The caller reads back and sees null.
      }
    },
    remove(key: string): void {
      try {
        storage()?.removeItem(key);
      } catch {
        // Ignore.
      }
    },
    keys(): string[] {
      const area = storage();
      if (area === undefined) return [];
      try {
        return Array.from({ length: area.length }, (_, i) => area.key(i)).filter(
          (key): key is string => key !== null,
        );
      } catch {
        return [];
      }
    },
  };
}

function watchOtherTabs(raw: ReturnType<typeof rawStore>) {
  return (key: StorageKey, listener: (newValue: string | null) => void): (() => void) => {
    const onStorage = (event: StorageEvent): void => {
      if (event.storageArea !== raw.storage()) return; // a sessionStorage event from an iframe
      if (event.key === null)
        listener(null); // another tab called clear(): every key is gone
      else if (event.key === key) listener(event.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
    };
  };
}

const local = rawStore(() => globalThis.localStorage);
const session = rawStore(() => globalThis.sessionStorage);

export const localStore: SharedKeyValueStore = { ...typed(local), watch: watchOtherTabs(local) };
export const sessionStore: KeyValueStore = typed(session);

/** oidc.* keys in localStorage: the sign-in can end in another tab (email link, PRD ID-02). */
export const oidcStateStore: PrefixedStore = prefixed(local, StoragePrefixes.oidcState);

function typed(raw: ReturnType<typeof rawStore>): KeyValueStore {
  return {
    get: (k) => raw.get(k),
    set: (k, v) => {
      raw.set(k, v);
    },
    remove: (k) => {
      raw.remove(k);
    },
  };
}

function prefixed(raw: ReturnType<typeof rawStore>, prefix: StoragePrefix): PrefixedStore {
  return {
    get: (name) => raw.get(prefix + name),
    set: (name, value) => {
      raw.set(prefix + name, value);
    },
    remove: (name) => {
      raw.remove(prefix + name);
    },
    names: () =>
      raw
        .keys()
        .filter((k) => k.startsWith(prefix))
        .map((k) => k.slice(prefix.length)),
  };
}
export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];

export interface KeyValueStore {
  get(key: StorageKey): string | null;
  set(key: StorageKey, value: string): void;
  remove(key: StorageKey): void;
}

/** Keys that older versions wrote (TRD 10.7). The boot removes them once. Nothing reads them. */
const RETIRED_LOCAL_KEYS = ['comms.ui.locale'] as const;

export function removeRetiredKeys(): void {
  // Use the same safe raw store that localStore uses: blocked storage must never break the start.
  for (const key of RETIRED_LOCAL_KEYS) local.remove(key);
}
