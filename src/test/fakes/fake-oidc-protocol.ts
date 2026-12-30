import {
  type OidcProtocol,
  type SignInMode,
  type SignOutRequest,
  type TokenSet,
  AuthUnavailableError,
  RefreshRejectedError,
} from '@/features/auth';
// fake-oidc-protocol.ts — a Keycloak with rotation.
export class FakeOidcProtocol implements OidcProtocol {
  refreshCalls = 0;
  nextRefresh: 'ok' | 'reject' | 'unavailable' = 'ok';
  readonly signInUrls: { mode: SignInMode; returnTo: string }[] = [];
  #valid: string | null = null;
  #counter = 0;

  /** A token set as after a sign-in, with `expiresInMs` left. Makes it the only valid refresh token. */
  issue(expiresInMs = 300_000, sub = 'user-1'): TokenSet {
    this.#counter += 1;
    const n = String(this.#counter);
    const now = Date.now();
    this.#valid = `rt-${n}`;
    return {
      v: 1,
      accessToken: `at-${n}`,
      refreshToken: `rt-${n}`,
      idToken: `id-${n}`,
      expiresAt: now + expiresInMs,
      scope: 'openid profile email',
      sessionState: null,
      claims: {
        iss: 'fake',
        sub,
        aud: 'comms-web',
        exp: Math.floor((now + expiresInMs) / 1_000),
        iat: Math.floor(now / 1_000),
      },
    };
  }

  async refresh(current: TokenSet): Promise<TokenSet> {
    this.refreshCalls += 1;
    await Promise.resolve(); // answer later, like the network
    if (this.nextRefresh === 'unavailable') throw new AuthUnavailableError();
    // Like Keycloak with refreshTokenMaxReuse 0: only the newest refresh token works.
    if (this.nextRefresh === 'reject' || current.refreshToken !== this.#valid)
      throw new RefreshRejectedError();
    return this.issue(300_000, current.claims.sub);
  }

  createSignInUrl(options: { mode: SignInMode; returnTo: string }): Promise<string> {
    this.signInUrls.push(options);
    return Promise.resolve(`https://keycloak.test/auth?mode=${options.mode}`);
  }
  completeSignIn(): Promise<{ tokenSet: TokenSet; returnTo: string }> {
    return Promise.resolve({ tokenSet: this.issue(), returnTo: '/' });
  }
  createSignOut(idTokenHint: string): Promise<SignOutRequest> {
    return Promise.resolve({
      action: 'https://keycloak.test/logout',
      fields: { id_token_hint: idTokenHint },
    });
  }
  clearSignInState(): void {
    this.signInUrls.length = 0;
  }
}
