import { StorageKeys } from '@/shared/lib/storage';
import { clearReauth, takeReauth } from './reauth';
import type { SignInMode } from './ports';
import { safeReturnTo } from './return-to';
import { saveReauth, type ReauthDraft } from './reauth';
import { backoffDelay } from '@/shared/lib/backoff';
import { RefreshRejectedError } from './ports';
import { AuthUnavailableError } from './ports';
import { needsRefresh, refreshDelayMs } from './refresh-schedule';
import { serializeTokenSet, type TokenSet } from './token-set';
import type { KeyValueStore } from '@/shared/lib/storage';
import type { OidcProtocol, LockPort, BrowserPort, TokenStorePort } from './ports';
import { parseTokenSet } from './token-set';
export const REFRESH_LOCK = 'comms:auth:refresh';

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
  /** sessionStore in the app: comms.reauth.v1 belongs to one tab. */
  readonly invites: KeyValueStore;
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
  readonly #listeners = new Set<() => void>();
  // useSyncExternalStore (C8). Arrow-function fields: the same function objects for the whole life
  // of the session, so React subscribes once.
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };
  readonly getSnapshot = (): AuthSnapshot => this.#snapshot;

  #setSnapshot(next: AuthSnapshot): void {
    this.#snapshot = Object.freeze(next);
    for (const listener of this.#listeners) listener();
  }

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
    if (current.claims.sub !== this.#snapshot.userId) {
      this.#adopt(current);
      return null; // Never send a pending request under another account.
    }
    if (!needsRefresh(current.expiresAt, Date.now())) return current.accessToken;
    try {
      return (await this.#replace(current.accessToken))?.accessToken ?? null;
    } catch (error) {
      // Keycloak is not reachable. A token that has not expired yet still works for this request.
      if (
        error instanceof AuthUnavailableError &&
        current.expiresAt > Date.now() &&
        this.#read()?.accessToken === current.accessToken
      )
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
    const owner = this.#snapshot.userId;
    for (let round = 0; round < 2; round += 1) {
      this.#inFlight ??= this.#refreshAcrossTabs(stale).finally(() => {
        this.#inFlight = null;
      });
      const result = await this.#inFlight;
      if (result && result.claims.sub !== owner) return null;
      if (result?.accessToken !== stale) return result;
    }
    throw new AuthUnavailableError();
  }
  /** Read comms.auth.v1 now. Also notices a removal that this tab missed (it slept). */
  #read(): TokenSet | null {
    const set = parseTokenSet(this.#deps.tokens.get());
    if (set === null && this.#snapshot.status === 'signedIn') this.endSession('otherTab');
    return set;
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
  /** Take over a token set from this tab or from another tab. */
  #adopt(set: TokenSet): void {
    const userId = set.claims.sub;
    const before = this.#snapshot;
    // Another person signed in in another tab (Q7): no data of the first person may stay in memory.
    if (before.status === 'signedIn' && before.userId !== userId) this.#runTeardowns();
    if (before.status !== 'signedIn' || before.userId !== userId)
      this.#setSnapshot(signedIn(userId));
    this.#plan();
  }

  #write(set: TokenSet) {
    this.#deps.tokens.set(serializeTokenSet(set));
    if (this.#read()?.refreshToken !== set.refreshToken) throw new AuthUnavailableError();
    this.#adopt(set);
  }
  readonly #teardowns: (() => void)[] = [];
  #draftSource: (() => ReauthDraft | null) | null = null;
  #restoredDraft: ReauthDraft | null = null;
  onUnauthorized(rejected?: string) {
    if (rejected !== undefined && this.#read()?.accessToken !== rejected) return;
    this.endSession('unauthorized');
  }
  /** End the session (TRD 7.2.5). The RealtimeClient calls it on close code 4001 (F5). */
  endSession(reason: SessionEndReason): void {
    this.#end(reason, reason !== 'otherTab');
  }

  /** Cleanup for session end, sign-out and user switch. Runs in registration order. */
  onTeardown(hook: () => void): () => void {
    this.#teardowns.push(hook);
    return () => {
      const index = this.#teardowns.indexOf(hook);
      if (index !== -1) this.#teardowns.splice(index, 1);
    };
  }

  /** F4/F7: the composer registers a function that returns the unsent text of the open conversation. */
  setDraftSource(source: (() => ReauthDraft | null) | null): void {
    this.#draftSource = source;
  }

  /** After a sign-in: the draft saved at the session end, once (F4/F7 read it). */
  takeRestoredDraft(): ReauthDraft | null {
    const draft = this.#restoredDraft;
    this.#restoredDraft = null;
    return draft;
  }

  #end(reason: SessionEndReason, clearStorage: boolean): void {
    const before = this.#snapshot;
    if (before.status !== 'signedIn' || before.userId === null) return; // only once
    const draft = this.#draftSource?.() ?? null; // 1. before anything is cleared
    clearTimeout(this.#timer);
    this.#runTeardowns(); // 2. real-time (F5), then the query cache
    if (clearStorage) this.#deps.tokens.remove(); // 3. every other tab follows
    saveReauth(this.#deps.reauth, {
      now: Date.now(),
      userId: before.userId,
      returnTo: this.#deps.browser.currentPath(),
      draft,
    }); // 4. this tab only, 10 minutes
    this.#setSnapshot(Object.freeze({ status: 'ended', userId: null, endReason: reason })); // 5. message
  }

  #runTeardowns(): void {
    this.#restoredDraft = null;
    this.#draftSource = null;
    for (const hook of [...this.#teardowns]) {
      try {
        hook();
      } catch (error) {
        console.warn('Session cleanup failed', error instanceof Error ? error.name : 'unknown');
      }
    }
  }
  readonly #stops: (() => void)[] = [];
  #timer: ReturnType<typeof setTimeout> | undefined;
  #failedRefreshes = 0;
  /** Watch other tabs and wake-up events, and plan the first refresh. Call once at boot. */
  #sync() {
    const set = this.#read();
    if (set) this.#adopt(set);
  }
  start(): void {
    if (this.#stops.length) return;
    this.#stops.push(
      this.#deps.tokens.watch(() => {
        this.#sync();
      }),
    );
    this.#sync();
    this.#stops.push(
      this.#deps.browser.onWake(() => {
        this.#sync();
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
  #completing: Promise<string> | null = null;
  signIn(returnTo = '/'): Promise<void> {
    return this.#redirect('signIn', returnTo);
  }

  /** Keycloak opens its registration page (prompt=create, Keycloak 26.1+, PRD ID-01). */
  signUp(returnTo = '/'): Promise<void> {
    return this.#redirect('signUp', returnTo);
  }

  async #redirect(mode: SignInMode, returnTo: string): Promise<void> {
    const url = await this.#deps.protocol.createSignInUrl({
      mode,
      returnTo: safeReturnTo(returnTo),
    });
    this.#deps.browser.navigate(url);
  }

  /** The /callback loader calls this. Runs once per page load; resolves to the path to open next. */
  completeSignIn(callbackUrl: string): Promise<string> {
    this.#completing ??= this.#complete(callbackUrl);
    return this.#completing;
  }

  async #complete(callbackUrl: string): Promise<string> {
    const { tokenSet, returnTo } = await this.#deps.protocol.completeSignIn(callbackUrl);
    this.#write(tokenSet); // other tabs sign in too (storage event)
    const restored = takeReauth(this.#deps.reauth, Date.now(), tokenSet.claims.sub);
    this.#restoredDraft = restored?.draft ?? null;
    return safeReturnTo(restored?.returnTo ?? returnTo);
  }

  /** Sign out on this device (ID-04). Other tabs follow through the storage event. */
  async signOut(): Promise<void> {
    const current = parseTokenSet(this.#deps.tokens.get());
    clearTimeout(this.#timer);
    this.#runTeardowns();
    this.#deps.tokens.remove();
    this.#deps.protocol.clearSignInState(); // oidc.* (TRD 10.7)
    clearReauth(this.#deps.reauth);
    this.#deps.invites.remove(StorageKeys.pendingInvite);
    this.#setSnapshot(SIGNED_OUT);
    if (current === null || !this.#deps.browser.isOnline()) {
      this.#deps.browser.navigate(this.#deps.signedOutPath);
      return;
    }
    try {
      // Q3: a form POST to Keycloak's end-session endpoint; Keycloak then redirects to /signed-out.
      this.#deps.browser.submitSignOut(await this.#deps.protocol.createSignOut(current.idToken));
    } catch {
      // Keycloak not reachable: this browser forgot the tokens; the Keycloak session expires by itself.
      this.#deps.browser.navigate(this.#deps.signedOutPath);
    }
  }
  /** Get a new token now, for example after the person verified the email address. */
  async refreshNow(): Promise<void> {
    const current = this.#read();
    if (current !== null) await this.#replace(current.accessToken);
  }
}
