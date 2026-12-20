import { StorageKeys, type KeyValueStore } from '@/shared/lib/storage';

/**
 * Invitation links carry a secret token in the URL fragment:
 *
 *     https://app.lalo.example/invite#<43-character token>
 *
 * Browsers never send the fragment to a server, so it cannot appear in server logs or in
 * a Referer header. This module makes sure the app keeps it that way (TRD section 10.5):
 *
 * 1. It runs before any other app code (first import in main.tsx).
 * 2. It reads the token from `location.hash` and removes the fragment at once with
 *    `history.replaceState`, so the token is not in the address bar, in browser history
 *    or in any later navigation.
 * 3. It keeps the token in local storage (all tabs) for at most 30 minutes, long
 *    enough to sign up, verify the email address and come back.
 *
 * The token later travels only in the path of two API calls (backend TRD 9.2), which the
 * backend keeps out of its logs.
 */
export const INVITE_PATH = '/invite';
export const INVITE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const PENDING_INVITE_TTL_MS = 30 * 60 * 1000;

export type InviteCapture =
  { readonly kind: 'none' } | { readonly kind: 'captured' } | { readonly kind: 'invalid' };

interface PendingInvite {
  readonly token: string;
  readonly capturedAt: number;
}

export interface CaptureEnvironment {
  readonly location: Pick<Location, 'pathname' | 'search' | 'hash'>;
  readonly history: Pick<History, 'replaceState' | 'state'>;
  readonly store: KeyValueStore;
  readonly now: () => number;
}

export function captureInviteFragment(env: CaptureEnvironment): InviteCapture {
  const { location, history, store } = env;
  if (location.pathname !== INVITE_PATH || location.hash === '') {
    return { kind: 'none' };
  }

  // Remove the fragment first, before any check: even an invalid token must not stay.
  const token = location.hash.slice(1);
  history.replaceState(history.state, '', `${location.pathname}${location.search}`);

  if (!INVITE_TOKEN_PATTERN.test(token)) {
    store.remove(StorageKeys.pendingInvite);
    return { kind: 'invalid' };
  }
  const pending: PendingInvite = { token, capturedAt: env.now() };
  store.set(StorageKeys.pendingInvite, JSON.stringify(pending));
  return { kind: 'captured' };
}

/** The pending invitation token, or null when there is none or it is older than 30 minutes. */
export function readPendingInvite(env: Pick<CaptureEnvironment, 'store' | 'now'>): string | null {
  const raw = env.store.get(StorageKeys.pendingInvite);
  if (raw === null) return null;
  try {
    const pending = JSON.parse(raw) as Partial<PendingInvite>;
    const fresh =
      typeof pending.capturedAt === 'number' &&
      env.now() - pending.capturedAt <= PENDING_INVITE_TTL_MS;
    if (fresh && typeof pending.token === 'string' && INVITE_TOKEN_PATTERN.test(pending.token)) {
      return pending.token;
    }
  } catch {
    // Fall through: a damaged value is removed.
  }
  env.store.remove(StorageKeys.pendingInvite);
  return null;
}

/** Call after the invitation was accepted or rejected for good. */
export function clearPendingInvite(env: Pick<CaptureEnvironment, 'store'>): void {
  env.store.remove(StorageKeys.pendingInvite);
}

/** The boot step (TRD 10.5): capture a fragment, or drop an expired pending token (Q5: local storage outlives the tab). */
export function captureAtStart(env: CaptureEnvironment): InviteCapture {
  const capture = captureInviteFragment(env);
  if (capture.kind === 'none') readPendingInvite(env); // removes a value older than 30 minutes; keeps a fresh one
  return capture;
}
