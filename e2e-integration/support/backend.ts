import { expect, type APIRequestContext } from '@playwright/test';
export const LOCAL_PASSWORD = 'Local-dev-pass-1'; // backend TRD 14.8: not a secret, local only

export async function displayNameOf(request: APIRequestContext, email: string): Promise<string> {
  const tokenResponse = await request.post(
    'http://localhost:8180/realms/lalo/protocol/openid-connect/token',
    {
      form: {
        grant_type: 'password',
        client_id: 'lalo-dev-cli',
        username: email,
        password: LOCAL_PASSWORD,
        scope: 'openid',
      },
    },
  );
  expect(tokenResponse.ok()).toBe(true);
  const token: unknown = await tokenResponse.json();
  if (
    typeof token !== 'object' ||
    token === null ||
    !('access_token' in token) ||
    typeof token.access_token !== 'string'
  ) {
    throw new Error('No access token from lalo-dev-cli.'); // never print the token
  }
  const me = await request.get('http://127.0.0.1:8080/v1/me', {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  const body: unknown = await me.json();
  if (
    typeof body !== 'object' ||
    body === null ||
    !('displayName' in body) ||
    typeof body.displayName !== 'string'
  ) {
    throw new Error('GET /v1/me has no displayName.');
  }
  return body.displayName;
}
