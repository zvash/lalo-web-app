import type { ReactNode } from 'react';
import { AuthSessionContext } from './session';
import type { AuthSession } from '../model/auth-session';
export function AuthSessionProvider({
  session,
  children,
}: {
  session: AuthSession;
  children: ReactNode;
}) {
  return <AuthSessionContext value={session}>{children}</AuthSessionContext>;
}
