/**
 * Side-effect module: main.tsx imports it FIRST, so the invitation token is removed from
 * the URL before any other module runs (TRD section 10.5). Keep its imports minimal.
 */
import { sessionStore } from '@/shared/lib/storage';
import { captureInviteFragment, type InviteCapture } from './capture-invite-fragment';

export const initialInviteCapture: InviteCapture = captureInviteFragment({
  location: window.location,
  history: window.history,
  store: sessionStore,
  now: () => Date.now(),
});
