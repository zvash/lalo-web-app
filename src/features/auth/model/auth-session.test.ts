import { takeReauth } from './reauth';
import { RefreshRejectedError } from './ports';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { FakeLocks } from '@/test/fakes/fake-locks';
import { FakeOidcProtocol } from '@/test/fakes/fake-oidc-protocol';
import { createStorageHub } from '@/test/fakes/memory-storage';
import { localStore, sessionStore, StorageKeys } from '@/shared/lib/storage';
import { AuthSession, type AuthSessionDeps } from './auth-session';
import { AuthUnavailableError } from './ports';

function createSession({
  hub,
  keycloak,
  ...deps
}: {
  hub: ReturnType<typeof createStorageHub>;
  keycloak: FakeOidcProtocol;
} & Partial<AuthSessionDeps>) {
  return new AuthSession({
    protocol: keycloak,
    tokens: hub.tab(),
    locks: new FakeLocks(),
    invites: localStore,
    reauth: sessionStore,
    signedOutPath: '/signed-out',
    browser: {
      currentPath: () => '/w/1',
      navigate: vi.fn(),
      submitSignOut: vi.fn(),
      onWake: () => vi.fn(),
      isOnline: () => true,
    },
    ...deps,
  });
}
function setup(life = 300000) {
  const hub = createStorageHub();
  const keycloak = new FakeOidcProtocol();
  hub.seed(keycloak.issue(life));
  return { hub, keycloak, session: createSession({ hub, keycloak }) };
}
describe('AuthSession tokens', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      now: new Date('2026-12-16T09:00:00Z'),
      toFake: ['setTimeout', 'clearTimeout', 'Date'],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('ID-03: ten concurrent getAccessToken() calls make one refresh', async () => {
    const hub = createStorageHub();
    const keycloak = new FakeOidcProtocol();
    hub.seed(keycloak.issue(30_000)); // 30 s left: every caller needs a refresh first
    const session = createSession({ hub, keycloak });

    const tokens = await Promise.all(Array.from({ length: 10 }, () => session.getAccessToken()));

    expect(keycloak.refreshCalls).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(['at-2'])); // everyone got the new token
  });
  it('ID-03: reads a fresh token locally and forces a refresh on rejection', async () => {
    const { session, keycloak, hub } = setup();
    expect(await session.getAccessToken()).toBe('at-1');
    expect(keycloak.refreshCalls).toBe(0);
    expect(await session.forceRefresh('at-1')).toBe('at-2');
    hub.tab().remove();
    expect(await session.getAccessToken()).toBeNull();
  });
  it('ID-03: uses a valid token while offline and retries after a failure', async () => {
    const { session, keycloak } = setup(1000);
    keycloak.nextRefresh = 'unavailable';
    expect(await session.getAccessToken()).toBe('at-1');
    vi.advanceTimersByTime(1000);
    await expect(session.getAccessToken()).rejects.toThrow(AuthUnavailableError);
    keycloak.nextRefresh = 'ok';
    expect(await session.getAccessToken()).toBe('at-2');
  });
  it('ID-03: two sessions that share storage and the lock make one Keycloak call', async () => {
    const hub = createStorageHub();
    const keycloak = new FakeOidcProtocol();
    const locks = new FakeLocks();
    hub.seed(keycloak.issue(30_000));
    const tabA = createSession({ hub, keycloak, locks });
    const tabB = createSession({ hub, keycloak, locks });

    const [a, b] = await Promise.all([tabA.getAccessToken(), tabB.getAccessToken()]);

    expect(keycloak.refreshCalls).toBe(1);
    expect(a).toBe('at-2');
    expect(b).toBe('at-2'); // B waited for the lock, read again and used A's token
  });
  it('ID-12: invalid_grant ends the session and clears the shared token set', async () => {
    const { session, keycloak, hub } = setup(1);
    const stop = vi.fn();
    session.onTeardown(stop);
    keycloak.nextRefresh = 'reject';
    expect(await session.getAccessToken()).toBeNull();
    expect(hub.raw()).toBeNull();
    expect(session.getSnapshot()).toMatchObject({ status: 'ended', endReason: 'refreshRejected' });
    expect(stop).toHaveBeenCalledOnce();
  });
  it('ID-03: ignores a rejection after rotation', async () => {
    const { session, keycloak, hub } = setup(1);
    vi.spyOn(keycloak, 'refresh').mockImplementationOnce(() => {
      hub.seed(keycloak.issue());
      return Promise.reject(new RefreshRejectedError());
    });
    expect(await session.getAccessToken()).toBe('at-2');
    expect(session.getSnapshot().status).toBe('signedIn');
  });
  it('ID-04: a late refresh cannot undo sign-out', async () => {
    const { session, keycloak, hub } = setup(1);
    vi.spyOn(keycloak, 'refresh').mockImplementationOnce(() => {
      hub.tab().remove();
      return Promise.resolve(keycloak.issue());
    });
    expect(await session.getAccessToken()).toBeNull();
    expect(hub.raw()).toBeNull();
  });
  it('ID-03: without the lock two tabs submit the same refresh token', async () => {
    const { hub, keycloak } = setup(1);
    const tabs = [1, 2].map(() =>
      createSession({ hub, keycloak, locks: { withLock: (_, task) => task() } }),
    );
    await Promise.all(tabs.map((tab) => tab.getAccessToken()));
    expect(keycloak.refreshCalls).toBe(2);
  });
  it.each([
    [0, 240_000],
    [0.9999, 230_001],
  ])(
    'ID-03: plans the refresh 60 to 70 seconds before expiry (random %f)',
    async (random, firesAfter) => {
      const hub = createStorageHub();
      const keycloak = new FakeOidcProtocol();
      hub.seed(keycloak.issue(300_000));
      const session = createSession({ hub, keycloak, random: () => random });
      session.start();

      await vi.advanceTimersByTimeAsync(firesAfter - 1);
      expect(keycloak.refreshCalls).toBe(0);
      await vi.advanceTimersByTimeAsync(1);
      expect(keycloak.refreshCalls).toBe(1);
      session.stop();
    },
  );
  it('ID-03: starts immediately when due, backs off and plans again', async () => {
    const { hub, keycloak } = setup(20000);
    const session = createSession({ hub, keycloak, random: () => 0 });
    keycloak.nextRefresh = 'unavailable';
    session.start();
    await vi.advanceTimersByTimeAsync(999);
    expect(keycloak.refreshCalls).toBe(1);
    expect(session.getSnapshot().status).toBe('signedIn');
    keycloak.nextRefresh = 'ok';
    await vi.advanceTimersByTimeAsync(1);
    expect(keycloak.refreshCalls).toBe(2);
    await vi.advanceTimersByTimeAsync(240000);
    expect(keycloak.refreshCalls).toBe(3);
    session.stop();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('ID-03: waits for online before refreshing on wake', async () => {
    const { hub, keycloak } = setup(45000);
    const online = vi.fn(() => false);
    const onWake = vi.fn((_fn: () => void) => vi.fn());
    const session = createSession({
      hub,
      keycloak,
      browser: {
        onWake,
        isOnline: online,
        currentPath: () => '/',
        navigate: vi.fn(),
        submitSignOut: vi.fn(),
      },
    });
    session.start();
    expect(keycloak.refreshCalls).toBe(0);
    online.mockReturnValue(true);
    onWake.mock.calls[0]?.[0]();
    await vi.advanceTimersByTimeAsync(0);
    expect(keycloak.refreshCalls).toBe(1);
    session.stop();
  });
  it('ID-04: a storage event that removes the token set ends the session in the other tab', async () => {
    const hub = createStorageHub();
    const keycloak = new FakeOidcProtocol();
    hub.seed(keycloak.issue());
    const tabA = createSession({ hub, keycloak });
    const tabB = createSession({ hub, keycloak });
    tabA.start();
    tabB.start();

    await tabA.signOut();
    await Promise.resolve(); // let the fake storage event arrive

    expect(tabB.getSnapshot()).toEqual({ status: 'ended', userId: null, endReason: 'otherTab' });
  });
  it('ID-03: keeps the snapshot and skips notifications during refresh', async () => {
    const { session } = setup(1);
    const before = session.getSnapshot();
    const changed = vi.fn();
    const stop = session.subscribe(changed);
    await session.getAccessToken();
    expect(session.getSnapshot()).toBe(before);
    expect(changed).not.toHaveBeenCalled();
    session.endSession('revoked');
    expect(changed).toHaveBeenCalledOnce();
    stop();
  });
  it('ID-03: signs in from storage and clears data before a user switch', async () => {
    const hub = createStorageHub();
    const keycloak = new FakeOidcProtocol();
    const session = createSession({ hub, keycloak });
    session.start();
    const events: string[] = [];
    session.onTeardown(() => {
      events.push('clear');
    });
    session.subscribe(() => {
      events.push(session.getSnapshot().userId ?? 'none');
    });
    for (const user of ['one', 'two']) {
      hub.tab().set(JSON.stringify(keycloak.issue(300000, user)));
      await Promise.resolve();
    }
    expect(events).toEqual(['one', 'clear', 'two']);
    session.stop();
  });
  it('ID-12: saves the re-sign-in record and runs hooks in order once', () => {
    const { session } = setup();
    const draft = { workspaceId: '1', conversationId: '2', text: 'unsent' };
    const events: string[] = [];
    session.setDraftSource(() => {
      events.push('draft');
      return draft;
    });
    session.onTeardown(() => {
      events.push('stop');
    });
    session.onTeardown(() => {
      events.push('clear');
    });
    session.subscribe(() => {
      events.push(session.getSnapshot().status);
    });
    session.onUnauthorized();
    session.endSession('revoked');
    expect(events).toEqual(['draft', 'stop', 'clear', 'ended']);
    expect(takeReauth(sessionStore, Date.now(), 'user-1')).toEqual({ draft, returnTo: '/w/1' });
  });
  it('ID-04: does not remove storage twice or end a signed out session', async () => {
    const hub = createStorageHub();
    const tokens = hub.tab();
    const remove = vi.spyOn(tokens, 'remove');
    const keycloak = new FakeOidcProtocol();
    const session = createSession({ hub, keycloak, tokens });
    session.endSession('revoked');
    expect(session.getSnapshot().status).toBe('signedOut');
    hub.seed(keycloak.issue());
    session.start();
    hub.tab().remove();
    await Promise.resolve();
    expect(session.getSnapshot().status).toBe('ended');
    expect(remove).not.toHaveBeenCalled();
    session.stop();
  });
  it('ID-01: sends safe paths for sign-in and registration', async () => {
    const { session, keycloak } = setup();
    await session.signIn('//evil.example');
    await session.signUp('/invite');
    expect(keycloak.signInUrls).toEqual([
      { mode: 'signIn', returnTo: '/' },
      { mode: 'signUp', returnTo: '/invite' },
    ]);
  });
  it('ID-03: exchanges once, stores tokens and restores the same user once', async () => {
    const { session, hub, keycloak } = setup();
    const draft = { workspaceId: '1', conversationId: '2', text: 'draft' };
    session.setDraftSource(() => draft);
    session.endSession('revoked');
    const exchange = vi.spyOn(keycloak, 'completeSignIn');
    const result = session.completeSignIn('callback');
    expect(session.completeSignIn('callback')).toBe(result);
    expect(await result).toBe('/w/1');
    expect(exchange).toHaveBeenCalledOnce();
    expect(hub.raw()).not.toBeNull();
    expect(session.takeRestoredDraft()).toEqual(draft);
    expect(session.takeRestoredDraft()).toBeNull();
  });
  it.each([true, false])(
    'ID-04: clears local state before sign-out (online %s)',
    async (online) => {
      const { keycloak, hub } = setup();
      const submitSignOut = vi.fn();
      const navigate = vi.fn();
      const session = createSession({
        hub,
        keycloak,
        browser: {
          navigate,
          submitSignOut,
          isOnline: () => online,
          currentPath: () => '/',
          onWake: () => vi.fn(),
        },
      });
      await session.signIn();
      localStore.set(StorageKeys.pendingInvite, 'pending');
      await session.signOut();
      expect(localStore.get(StorageKeys.pendingInvite)).toBeNull();
      expect(keycloak.signInUrls).toHaveLength(0);
      expect(hub.raw()).toBeNull();
      expect(takeReauth(sessionStore, Date.now(), 'user-1')).toBeNull();
      if (online)
        expect(submitSignOut).toHaveBeenCalledWith(
          expect.objectContaining({ fields: { id_token_hint: 'id-1' } }),
        );
      else expect(navigate).toHaveBeenCalledWith('/signed-out');
    },
  );
});
it('ID-09: a pending request cannot take a different account token', async () => {
  const { session, keycloak, hub } = setup();
  hub.seed(keycloak.issue(300000, 'other'));
  expect(await session.getAccessToken()).toBeNull();
  expect(session.getSnapshot().userId).toBe('other');
  session.onUnauthorized('at-1');
  expect(await session.getAccessToken()).toBe('at-2');
});
it('ID-02: refreshNow replaces a fresh token after verification', async () => {
  const { session } = setup();
  await session.refreshNow();
  expect(await session.getAccessToken()).toBe('at-2');
});
