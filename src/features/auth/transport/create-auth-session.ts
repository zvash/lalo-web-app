import { AuthSession } from '../model/auth-session';
import { createBrowserPort } from './browser-port';
import { createWebLocks } from './web-locks';
import { createOidcProtocol } from './oidc-protocol';
import type { RuntimeConfig } from '@/shared/config';
import { localStore, sessionStore, oidcStateStore, StorageKeys } from '@/shared/lib/storage';
export function createBrowserAuthSession(config: RuntimeConfig): AuthSession {
  return new AuthSession({
    protocol: createOidcProtocol(config.oidc, window.location.origin, oidcStateStore),
    locks: createWebLocks(),
    tokens: {
      get: () => localStore.get(StorageKeys.authTokenSet),
      set: (value) => {
        localStore.set(StorageKeys.authTokenSet, value);
      },
      remove: () => {
        localStore.remove(StorageKeys.authTokenSet);
      },
      watch: (listener) => localStore.watch(StorageKeys.authTokenSet, listener),
    },
    invites: localStore,
    reauth: sessionStore,
    browser: createBrowserPort(),
    signedOutPath: config.oidc.postLogoutRedirectPath,
  });
}
