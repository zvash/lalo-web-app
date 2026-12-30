import type { BrowserContext, Route } from '@playwright/test';

export const AUTHORITY = 'http://localhost:8180/realms/comms'; // public/config.json
const OIDC = `${AUTHORITY}/protocol/openid-connect`;
const APP_ORIGIN = 'http://127.0.0.1:4173';
/** The browser checks CORS even for a faked response (C13, C16). */
const CORS = { 'access-control-allow-origin': APP_ORIGIN };
const AUTH_TIME = 1_800_000_000; // stays the same across refreshes, like Keycloak

export class FakeKeycloak {
  holdCallback = false;
  callbackUrl = '';
  readonly tokenRequests: { readonly grantType: string }[] = [];
  readonly logoutRequests: { readonly method: string; readonly url: string }[] = [];
  /** Every token, code and state this fake handed out, for the privacy test. */
  readonly secrets: string[] = [];
  authorizeParams: URLSearchParams | null = null;
  refreshAnswer: 'ok' | 'invalid_grant' = 'ok';
  latestAccessToken: string | null = null;
  #validRefreshToken: string | null = null;
  #counter = 0;
  readonly #userId: string;

  constructor(userId = '00000000-0000-4000-8000-100000000004') {
    this.#userId = userId;
  }

  refreshCount(): number {
    return this.tokenRequests.filter((r) => r.grantType === 'refresh_token').length;
  }

  async install(context: BrowserContext): Promise<void> {
    await context.route(`${AUTHORITY}/.well-known/openid-configuration`, (route) =>
      route.fulfill({ json: this.#discovery(), headers: CORS }),
    );
    // URL predicates avoid glob surprises with "?" in the query string.
    await context.route(
      (url) => url.href.startsWith(`${OIDC}/auth`),
      (route) => this.#authorize(route),
    );
    await context.route(`${OIDC}/token`, (route) => this.#token(route));
    await context.route(
      (url) => url.href.startsWith(`${OIDC}/logout`),
      (route) => this.#logout(route),
    );
  }

  #discovery() {
    return {
      issuer: AUTHORITY,
      authorization_endpoint: `${OIDC}/auth`,
      token_endpoint: `${OIDC}/token`,
      end_session_endpoint: `${OIDC}/logout`,
      jwks_uri: `${OIDC}/certs`,
      response_modes_supported: ['query', 'fragment'],
      code_challenge_methods_supported: ['S256'],
      prompt_values_supported: ['none', 'login', 'consent', 'create'],
    };
  }

  async #authorize(route: Route): Promise<void> {
    const params = new URL(route.request().url()).searchParams;
    this.authorizeParams = params;
    const state = params.get('state') ?? '';
    this.secrets.push(state);
    const answer = new URLSearchParams({
      state,
      session_state: 'sid-1',
      iss: AUTHORITY,
      code: this.#secret('code'),
    });
    const target = new URL(params.get('redirect_uri') ?? `${APP_ORIGIN}/callback`);
    if (params.get('response_mode') === 'fragment') target.hash = answer.toString();
    else target.search = answer.toString();
    if (this.holdCallback) {
      this.callbackUrl = target.href;
      await route.fulfill({ contentType: 'text/html', body: '<p>Check your email</p>' });
      return;
    }
    await route.fulfill({ status: 302, headers: { location: target.href } }); // "the password was right"
  }

  async #token(route: Route): Promise<void> {
    const form = new URLSearchParams(route.request().postData() ?? '');
    const grantType = form.get('grant_type') ?? '';
    const verifier = form.get('code_verifier');
    if (verifier) this.secrets.push(verifier);
    this.tokenRequests.push({ grantType });
    if (grantType === 'refresh_token') {
      // Like Keycloak with refreshTokenMaxReuse 0: only the newest refresh token works.
      const reused = form.get('refresh_token') !== this.#validRefreshToken;
      if (reused || this.refreshAnswer === 'invalid_grant') {
        await route.fulfill({
          status: 400,
          json: { error: 'invalid_grant', error_description: 'Token is not active' },
          headers: CORS,
        });
        return;
      }
    }
    await route.fulfill({ json: this.#issue(), headers: CORS });
  }

  async #logout(route: Route): Promise<void> {
    const request = route.request();
    this.logoutRequests.push({ method: request.method(), url: request.url() });
    const params =
      request.method() === 'POST'
        ? new URLSearchParams(request.postData() ?? '')
        : new URL(request.url()).searchParams;
    this.#validRefreshToken = null; // the Keycloak session ends
    await route.fulfill({
      status: 302,
      headers: { location: params.get('post_logout_redirect_uri') ?? `${APP_ORIGIN}/signed-out` },
    });
  }

  #issue() {
    const now = Math.floor(Date.now() / 1_000);
    const accessToken = this.#secret('at');
    const refreshToken = this.#secret('rt');
    this.latestAccessToken = accessToken;
    this.#validRefreshToken = refreshToken;
    const idToken = unsignedJwt({
      iss: AUTHORITY,
      sub: this.#userId,
      aud: 'comms-web',
      azp: 'comms-web',
      exp: now + 300,
      iat: now,
      auth_time: AUTH_TIME,
    });
    this.secrets.push(idToken);
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      id_token: idToken,
      token_type: 'Bearer',
      expires_in: 300,
      refresh_expires_in: 604_800,
      scope: 'openid profile email',
      session_state: 'sid-1',
    };
  }

  #secret(kind: string): string {
    this.#counter += 1;
    const value = `${kind}-${String(this.#counter)}-${crypto.randomUUID()}`;
    this.secrets.push(value);
    return value;
  }
}

/** oidc-client-ts decodes the ID token but does not check its signature; the fake needs none. */
function unsignedJwt(claims: Record<string, unknown>): string {
  const part = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'none', typ: 'JWT' })}.${part(claims)}.`;
}
