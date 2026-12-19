import { replace } from 'react-router';
import type { AuthSession } from '@/features/auth';
import type { OidcCallbackCapture } from '../boot/capture-oidc-callback';
export interface CallbackFailure {
  readonly failed: 'missing' | 'rejected';
}

export function callbackLoader(deps: {
  auth: Pick<AuthSession, 'completeSignIn' | 'getSnapshot'>;
  callback: OidcCallbackCapture;
}) {
  let pending: Promise<string | null> | null = null;
  return async () => {
    const signedIn = (): boolean => deps.auth.getSnapshot().status === 'signedIn';
    if (deps.callback.kind !== 'captured') {
      // Opened by hand, by Back or by a reload: nothing to finish.
      return signedIn() ? replace('/') : ({ failed: 'missing' } satisfies CallbackFailure);
    }
    // Once per page load, even if the loader runs again.
    pending ??= deps.auth.completeSignIn(deps.callback.url).catch((error: unknown) => {
      console.warn('Sign-in did not finish', error instanceof Error ? error.name : typeof error);
      return null;
    });
    const returnTo = await pending;
    if (returnTo !== null) return replace(returnTo); // replace: /callback leaves no history entry
    // "No matching state" after Back into Keycloak while still signed in: just go home.
    return signedIn() ? replace('/') : ({ failed: 'rejected' } satisfies CallbackFailure);
  };
}
