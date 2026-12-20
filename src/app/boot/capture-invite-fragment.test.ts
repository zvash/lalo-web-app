import { beforeEach, describe, expect, it } from 'vitest';
import { localStore, StorageKeys } from '@/shared/lib/storage';
import {
  captureAtStart,
  captureInviteFragment,
  clearPendingInvite,
  PENDING_INVITE_TTL_MS,
  readPendingInvite,
  type CaptureEnvironment,
} from './capture-invite-fragment';

const TOKEN = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcde';

function browserEnv(now = 1_000): CaptureEnvironment {
  return {
    location: window.location,
    history: window.history,
    store: localStore,
    now: () => now,
  };
}

describe('invitation fragment capture (TRD 10.5)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('ORG-05: keeps the token and removes the fragment from the URL', () => {
    window.history.replaceState(null, '', `/invite#${TOKEN}`);
    const result = captureInviteFragment(browserEnv());

    expect(result.kind).toBe('captured');
    expect(window.location.hash).toBe('');
    expect(window.location.href).not.toContain(TOKEN);
    expect(window.location.pathname).toBe('/invite');
    expect(readPendingInvite(browserEnv())).toBe(TOKEN);
  });

  it('keeps the query string but never the fragment', () => {
    window.history.replaceState(null, '', `/invite?utm=mail#${TOKEN}`);
    captureInviteFragment(browserEnv());
    expect(window.location.search).toBe('?utm=mail');
    expect(window.location.hash).toBe('');
  });

  it('removes a malformed token and stores nothing', () => {
    window.history.replaceState(null, '', '/invite#not-a-token');
    const result = captureInviteFragment(browserEnv());
    expect(result.kind).toBe('invalid');
    expect(window.location.hash).toBe('');
    expect(window.localStorage.getItem(StorageKeys.pendingInvite)).toBeNull();
  });

  it('ignores fragments on other pages', () => {
    window.history.replaceState(null, '', '/o/123#section');
    expect(captureInviteFragment(browserEnv()).kind).toBe('none');
    expect(window.location.hash).toBe('#section');
  });

  it('forgets the token after 30 minutes', () => {
    window.history.replaceState(null, '', `/invite#${TOKEN}`);
    captureInviteFragment(browserEnv(1_000));
    expect(readPendingInvite(browserEnv(1_000 + PENDING_INVITE_TTL_MS))).toBe(TOKEN);
    expect(readPendingInvite(browserEnv(1_001 + PENDING_INVITE_TTL_MS))).toBeNull();
    expect(window.localStorage.getItem(StorageKeys.pendingInvite)).toBeNull();
  });

  it('clears the token after use', () => {
    window.history.replaceState(null, '', `/invite#${TOKEN}`);
    captureInviteFragment(browserEnv());
    clearPendingInvite(browserEnv());
    expect(readPendingInvite(browserEnv())).toBeNull();
  });
});

it('ORG-05: boot keeps a fresh invitation and drops expired or damaged data', () => {
  window.history.replaceState(null, '', '/invite#' + TOKEN);
  captureAtStart(browserEnv());
  captureAtStart(browserEnv(2000));
  expect(readPendingInvite(browserEnv())).toBe(TOKEN);
  captureAtStart(browserEnv(2000 + PENDING_INVITE_TTL_MS));
  expect(localStore.get(StorageKeys.pendingInvite)).toBeNull();
  localStore.set(StorageKeys.pendingInvite, '{');
  captureAtStart(browserEnv());
  expect(localStore.get(StorageKeys.pendingInvite)).toBeNull();
});
