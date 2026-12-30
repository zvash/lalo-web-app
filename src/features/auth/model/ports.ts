import type { TokenSet } from './token-set';

export type SignInMode = 'signIn' | 'signUp';

/** The OIDC protocol: transport/oidc-protocol.ts in the app, a fake in tests. */
export interface OidcProtocol {
  /** Save the PKCE verifier and the state (oidc.* keys) and return Keycloak's authorize URL. */
  createSignInUrl(options: {
    readonly mode: SignInMode;
    readonly returnTo: string;
  }): Promise<string>;
  /** Check the state and exchange the code. `callbackUrl` is the URL captured at boot. */
  completeSignIn(
    callbackUrl: string,
  ): Promise<{ readonly tokenSet: TokenSet; readonly returnTo: string }>;
  /** refresh_token grant. Throws RefreshRejectedError (session over) or AuthUnavailableError (try later). */
  refresh(current: TokenSet): Promise<TokenSet>;
  /** Form fields for the end-session POST (Q3). */
  createSignOut(idTokenHint: string): Promise<SignOutRequest>;
  /** Remove every oidc.* key. */
  clearSignInState(): void;
}

export interface SignOutRequest {
  readonly action: string;
  readonly fields: Readonly<Record<string, string>>;
}

/** A named exclusive lock shared by all tabs: Web Locks in the app, a queue in tests. */
export interface LockPort {
  withLock<T>(name: string, task: () => Promise<T>): Promise<T>;
}

/** The comms.auth.v1 key: the storage wrapper in the app, a memory hub in tests. */
export interface TokenStorePort {
  get(): string | null;
  set(value: string): void;
  remove(): void;
  /** Changes that OTHER tabs make (the storage event). */
  watch(listener: (value: string | null) => void): () => void;
}

/** Everything that needs window, document or location. */
export interface BrowserPort {
  currentPath(): string;
  navigate(url: string): void;
  submitSignOut(request: SignOutRequest): void;
  /** The tab became visible again, or the network came back. */
  onWake(listener: () => void): () => void;
  isOnline(): boolean;
}

/** Keycloak rejected the refresh token (invalid_grant): the session is over. */
export class RefreshRejectedError extends Error {
  constructor() {
    super('The identity provider rejected the refresh token.');
    this.name = 'RefreshRejectedError';
  }
}

/** Network error, timeout, server error or lock timeout: the session may be fine. Try again later. */
export class AuthUnavailableError extends Error {
  constructor() {
    super('The identity provider cannot be reached.');
    this.name = 'AuthUnavailableError';
  }
}
