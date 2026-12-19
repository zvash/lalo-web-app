import { ErrorResponse, OidcClient, type RefreshState, type SigninResponse } from 'oidc-client-ts';
import type { RuntimeConfig } from '@/shared/config';
import type { PrefixedStore } from '@/shared/lib/storage';
import { AuthUnavailableError, RefreshRejectedError, type OidcProtocol } from '../model/ports';
import type { TokenSet } from '../model/token-set';
import { toStateStore } from './oidc-state-store';

/** OAuth errors after which a retry cannot help: the session is over. */
const FINAL_ERRORS = new Set([
  'invalid_grant',
  'invalid_client',
  'unauthorized_client',
  'unsupported_grant_type',
  'invalid_scope',
]);

export function createOidcProtocol(
  oidc: RuntimeConfig['oidc'],
  appOrigin: string,
  state: PrefixedStore,
): OidcProtocol {
  const postLogoutRedirectUri = new URL(oidc.postLogoutRedirectPath, appOrigin).href;
  // OidcClient: protocol only. No user store, no timers, no session iframe (Q2).
  const client = new OidcClient({
    authority: oidc.authority,
    client_id: oidc.clientId,
    redirect_uri: new URL(oidc.redirectPath, appOrigin).href,
    post_logout_redirect_uri: postLogoutRedirectUri,
    scope: oidc.scope,
    response_type: 'code',
    response_mode: 'fragment', // Q4: code and state never reach a server or its logs
    loadUserInfo: false, // the profile comes from GET /v1/me
    requestTimeoutInSeconds: 10, // a stuck token request must not hold the cross-tab lock for long
    stateStore: toStateStore(state),
  });

  return {
    async createSignInUrl({ mode, returnTo }) {
      await client.clearStaleState();
      const request = await client.createSigninRequest({
        state: { returnTo }, // kept in the oidc.* entry, never in the URL
        ui_locales: document.documentElement.lang, // Q13: Keycloak pages in the UI language when it has it
        ...(mode === 'signUp' ? { prompt: 'create' } : {}),
      });
      return request.url;
    },
    async completeSignIn(callbackUrl) {
      await client.clearStaleState();
      const url = new URL(callbackUrl);
      if (!url.hash && url.search) {
        url.hash = url.search.slice(1);
        url.search = '';
      }
      const response = await client.processSigninResponse(url.href); // checks state, exchanges code
      return { tokenSet: toTokenSet(response, null), returnTo: returnToOf(response.userState) };
    },
    async refresh(current) {
      let response: SigninResponse;
      try {
        response = await client.useRefreshToken({
          timeoutInSeconds: 10,
          state: refreshGrant(current),
        });
      } catch (error) {
        // Never keep, wrap or log `error`: ErrorResponse.form holds the refresh token we sent.
        if (error instanceof ErrorResponse && FINAL_ERRORS.has(error.error ?? ''))
          throw new RefreshRejectedError();
        throw new AuthUnavailableError();
      }
      return toTokenSet(response, current);
    },
    async createSignOut(idTokenHint) {
      const action = await client.metadataService.getEndSessionEndpoint();
      if (action === undefined) throw new AuthUnavailableError();
      return {
        action,
        fields: {
          id_token_hint: idTokenHint,
          client_id: oidc.clientId,
          post_logout_redirect_uri: postLogoutRedirectUri,
        },
      };
    },
    clearSignInState() {
      for (const name of state.names()) state.remove(name);
    },
  };
}

function toTokenSet(response: SigninResponse, previous: TokenSet | null): TokenSet {
  const idToken = response.id_token ?? previous?.idToken; // Keycloak sends a new one; keep the old if not
  if (
    !response.access_token ||
    response.refresh_token === undefined ||
    idToken === undefined ||
    response.expires_at === undefined
  ) {
    throw new AuthUnavailableError(); // Keycloak always sends these; anything else is a broken answer
  }
  const { iss, sub, aud, exp, iat } = response.profile;
  return {
    v: 1,
    accessToken: response.access_token,
    refreshToken: response.refresh_token,
    idToken,
    expiresAt: response.expires_at * 1_000, // the library: arrival time + expires_in, in seconds
    scope: response.scope ?? previous?.scope ?? '',
    sessionState: response.session_state ?? previous?.sessionState ?? null,
    claims: { iss, sub, aud, exp, iat },
  };
}

function returnToOf(userState: unknown): string {
  if (
    typeof userState === 'object' &&
    userState !== null &&
    'returnTo' in userState &&
    typeof userState.returnTo === 'string'
  ) {
    return userState.returnTo;
  }
  return '/';
}

// 3.5.0 declares RefreshState but does not export its constructor in the browser build.

function refreshGrant(tokens: TokenSet): Readonly<RefreshState> {
  return {
    refresh_token: tokens.refreshToken,
    id_token: tokens.idToken,
    session_state: tokens.sessionState,
    scope: tokens.scope,
    profile: tokens.claims,
  };
}
