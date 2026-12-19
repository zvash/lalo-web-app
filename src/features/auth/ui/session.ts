import { use, createContext, useSyncExternalStore } from 'react';
import type { AuthSession, AuthSnapshot } from '../model/auth-session';
export const AuthSessionContext = createContext<AuthSession | null>(null);

export function useAuthSession(): AuthSession {
  const session = use(AuthSessionContext);
  if (session === null) throw new Error('useAuthSession() needs <AuthSessionProvider>.');
  return session;
}

/** Re-renders when the session starts, ends or changes user — not on a refresh (C8). */
export function useAuthSnapshot(): AuthSnapshot {
  const session = useAuthSession();
  return useSyncExternalStore(session.subscribe, session.getSnapshot);
}
