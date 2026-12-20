// src/app/boot/invite-fragment-guard.ts
import { localStore } from '@/shared/lib/storage';
import { captureAtStart, type InviteCapture } from './capture-invite-fragment';

export const initialInviteCapture: InviteCapture = captureAtStart({
  location: window.location,
  history: window.history,
  store: localStore, // Q5: every tab of the app sees the pending token
  now: () => Date.now(),
});
