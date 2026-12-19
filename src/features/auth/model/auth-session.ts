import { backoffDelay } from '@/shared/lib/backoff';
import { RefreshRejectedError } from './ports';
import { AuthUnavailableError } from './ports';
import { needsRefresh, refreshDelayMs } from './refresh-schedule';
import { serializeTokenSet, type TokenSet } from './token-set';
import type { KeyValueStore } from '@/shared/lib/storage';
import type { OidcProtocol, LockPort, BrowserPort, TokenStorePort } from './ports';
import { parseTokenSet } from './token-set';
export const REFRESH_LOCK = 'lalo:auth:refresh';

export type AuthStatus = 'signedOut' | 'signedIn' | 'ended';
export type SessionEndReason = 'refreshRejected' | 'unauthorized' | 'revoked' | 'otherTab';

/** What React reads (useSyncExternalStore). A new object only when one of the three values changes. */
export interface AuthSnapshot {
  readonly status: AuthStatus;
  readonly userId: string | null; // the Keycloak `sub`
  readonly endReason: SessionEndReason | null;
}

export interface AuthSessionDeps {
  readonly protocol: OidcProtocol;
  readonly locks: LockPort;
  readonly tokens: TokenStorePort;
  /** sessionStore in the app: lalo.reauth.v1 belongs to one tab. */
  readonly reauth: KeyValueStore;
  readonly browser: BrowserPort;
  readonly signedOutPath: string;
  /** Injected in tests; Math.random in the app. */
  readonly random?: () => number;
}

const SIGNED_OUT: AuthSnapshot = Object.freeze({
  status: 'signedOut',
  userId: null,
  endReason: null,
});

function signedIn(userId: string): AuthSnapshot {
  return Object.freeze({ status: 'signedIn', userId, endReason: null });
}

export class AuthSession {
  #snapshot: AuthSnapshot;
  readonly #deps: AuthSessionDeps;
  #inFlight: Promise<TokenSet | null> | null = null;
  getSnapshot = () => this.#snapshot;

  constructor(deps: AuthSessionDeps) {
    this.#deps = deps;
    // No network at construction: a stored token set means "signed in" until Keycloak says otherwise.
    const stored = parseTokenSet(deps.tokens.get());
    this.#snapshot = stored === null ? SIGNED_OUT : signedIn(stored.claims.sub);
  }
  /**
   * A valid access token for the next request, or null when there is no session.
   * Refreshes first when 60 s or less are left. Throws AuthUnavailableError when Keycloak cannot be
   * reached and the token has already expired; the API client then reports a network error.
   */
  async getAccessToken(): Promise<string | null> {
    const current = this.#read();
    if (current === null) return null;
    if (!needsRefresh(current.expiresAt, Date.now())) return current.accessToken;
    try {
      return (await this.#replace(current.accessToken))?.accessToken ?? null;
    } catch (error) {
      // Keycloak is not reachable. A token that has not expired yet still works for this request.
      if (error instanceof AuthUnavailableError && current.expiresAt > Date.now())
        return current.accessToken;
      throw error;
    }
  }

  /** The API rejected `rejectedToken` with 401: refresh once (shared) and return the new token. */
  async forceRefresh(rejectedToken: string): Promise<string | null> {
    return (await this.#replace(rejectedToken))?.accessToken ?? null;
  }

  /**
   * In-tab single flight (C6). Every caller that wants to replace a token awaits the same refresh.
   * A refresh that was already running may have started for an older token and may hand back `stale`
   * itself; then a second round starts a refresh for `stale`.
   */
  async #replace(stale: string): Promise<TokenSet | null> {
    for (let round = 0; round < 2; round += 1) {
      this.#inFlight ??= this.#refreshAcrossTabs(stale).finally(() => {
        this.#inFlight = null;
      });
      const result = await this.#inFlight;
      if (result?.accessToken !== stale) return result;
    }
    throw new AuthUnavailableError();
  }
  #read() {
    return parseTokenSet(this.#deps.tokens.get());
  }
  async #refreshAcrossTabs(stale: string): Promise<TokenSet | null> {
    return this.#deps.locks.withLock(REFRESH_LOCK, async () => {
      // Read again INSIDE the lock: the tab before us may have refreshed already (TRD 7.2.3).
      const stored = this.#read();
      if (stored === null) return null; // signed out meanwhile
      if (stored.accessToken !== stale && !needsRefresh(stored.expiresAt, Date.now())) {
        this.#adopt(stored);
        return stored; // another tab did the work: no Keycloak call
      }
      try {
        const next = await this.#deps.protocol.refresh(stored);
        const current = this.#read();
        if (current?.refreshToken !== stored.refreshToken) return current;
        this.#write(next); // the other tabs get a storage event
        return next;
      } catch (error) {
        if (!(error instanceof RefreshRejectedError)) throw error;
        // Compare-and-end (Q8): another tab may have rotated the set a moment ago, and this tab may
        // still have read the old copy. End the session only if the rejected set is still stored.
        const latest = this.#read();
        if (!latest) return null;
        if (latest.refreshToken !== stored.refreshToken) {
          this.#adopt(latest);
          return latest;
        }
        this.endSession('refreshRejected');
        return null;
      }
    });
  }
  #adopt(set: TokenSet) {
    if (this.#snapshot.userId !== set.claims.sub) this.#snapshot = signedIn(set.claims.sub);
  }
  #write(set: TokenSet) {
    this.#deps.tokens.set(serializeTokenSet(set));
    if (this.#read()?.refreshToken !== set.refreshToken) throw new AuthUnavailableError();
    this.#adopt(set);
    this.#plan();
  }
  readonly #teardowns: (() => void)[] = [];
  onTeardown(fn: () => void) {
    this.#teardowns.push(fn);
  }
  endSession(reason: SessionEndReason) {
    if (this.#snapshot.status !== 'signedIn') return;
    clearTimeout(this.#timer);
    for (const fn of this.#teardowns) fn();
    if (reason !== 'otherTab') this.#deps.tokens.remove();
    this.#snapshot = { status: 'ended', userId: null, endReason: reason };
  }
  readonly #stops: (() => void)[] = [];
  #timer: ReturnType<typeof setTimeout> | undefined;
  #failedRefreshes = 0;
  /** Watch other tabs and wake-up events, and plan the first refresh. Call once at boot. */
  start(): void {
    if (this.#stops.length) return;
    this.#stops.push(
      this.#deps.browser.onWake(() => {
        this.#checkNow();
      }),
    );
    this.#checkNow();
  }

  /** At boot and on wake-up: refresh now when the token is due (≤ 60 s left or expired), else plan. */
  #checkNow(): void {
    const current = this.#read();
    if (current !== null && needsRefresh(current.expiresAt, Date.now())) void this.#onTimer();
    else this.#plan();
  }

  stop(): void {
    for (const stop of this.#stops.splice(0)) stop();
    clearTimeout(this.#timer);
  }

  #plan(): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    if (!this.#stops.length) return;
    const current = this.#read();
    if (current === null || this.#snapshot.status !== 'signedIn') return;
    const delay = refreshDelayMs(current.expiresAt, Date.now(), this.#deps.random ?? Math.random);
    this.#timer = setTimeout(() => {
      void this.#onTimer();
    }, delay);
  }

  async #onTimer(): Promise<void> {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    if (!this.#stops.length) return;
    const current = this.#read();
    if (current === null || !this.#deps.browser.isOnline()) return; // `online` plans again
    try {
      await this.#replace(current.accessToken);
      this.#failedRefreshes = 0;
      this.#plan();
    } catch {
      if (!this.#stops.length || !this.#read()) return;
      clearTimeout(this.#timer);
      // Jittered backoff 1 s … 30 s (shared/lib/backoff). The session stays; requests still work
      // while the old token is valid (Step 3.2).
      const delay = backoffDelay(this.#failedRefreshes, {
        baseMs: 1_000,
        capMs: 30_000,
        minMs: 1_000,
        random: this.#deps.random ?? Math.random,
      });
      this.#failedRefreshes += 1;
      this.#timer = setTimeout(() => {
        void this.#onTimer();
      }, delay);
    }
  }
}
