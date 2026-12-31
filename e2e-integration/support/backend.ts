import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
export const LOCAL_PASSWORD = 'Local-dev-pass-1'; // backend TRD 14.8: not a secret, local only

export async function tokenFor(request: APIRequestContext, email: string): Promise<string> {
  const tokenResponse = await request.post(
    'http://localhost:8180/realms/comms/protocol/openid-connect/token',
    {
      form: {
        grant_type: 'password',
        client_id: 'comms-dev-cli',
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
    throw new Error('No access token from comms-dev-cli.'); // never print the token
  }
  return token.access_token;
}
export async function profileOf(request: APIRequestContext, email: string) {
  const accessToken = await tokenFor(request, email);
  const me = await request.get('http://127.0.0.1:8080/v1/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const body: unknown = await me.json();
  if (
    typeof body !== 'object' ||
    body === null ||
    !('fullName' in body) ||
    typeof body.fullName !== 'string' ||
    !('displayName' in body) ||
    typeof body.displayName !== 'string' ||
    !('userId' in body) ||
    typeof body.userId !== 'string' ||
    body.userId.length === 0 ||
    !('email' in body) ||
    typeof body.email !== 'string'
  ) {
    throw new Error('Invalid profile from GET /v1/me.');
  }
  return {
    fullName: body.fullName,
    displayName: body.displayName,
    userId: body.userId,
    email: body.email,
  };
}
export async function displayNameOf(request: APIRequestContext, email: string): Promise<string> {
  return (await profileOf(request, email)).displayName;
}

function isOrg(value: unknown): value is { id: string; slug: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'slug' in value &&
    typeof value.slug === 'string'
  );
}
function readPage(value: unknown) {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('items' in value) ||
    !Array.isArray(value.items) ||
    !('nextCursor' in value) ||
    (value.nextCursor !== null && typeof value.nextCursor !== 'string')
  )
    throw new Error('Invalid organization page.');
  const items: unknown[] = value.items;
  if (!items.every(isOrg)) throw new Error('Invalid organization list.');
  return { items, nextCursor: value.nextCursor };
}
export async function orgIdBySlug(
  request: APIRequestContext,
  email: string,
  slug: string,
): Promise<string> {
  const auth = { Authorization: `Bearer ${await tokenFor(request, email)}` };
  let cursor: string | null = null;
  do {
    const response: APIResponse = await request.get('http://127.0.0.1:8080/v1/orgs', {
      headers: auth,
      params: { limit: 100, ...(cursor === null ? {} : { cursor }) },
    });
    if (!response.ok()) throw new Error('Cannot list organizations.');
    const page: unknown = await response.json();
    const items = readPage(page); // a type guard: { items: { id, slug }[], nextCursor: string | null }
    const match = items.items.find((org) => org.slug === slug);
    if (match) return match.id;
    cursor = items.nextCursor;
  } while (cursor !== null);
  throw new Error('Missing seeded organization.');
}

export async function workspaceIdBySlug(
  request: APIRequestContext,
  email: string,
  slug: string,
): Promise<string> {
  const response = await request.get('http://127.0.0.1:8080/v1/me/workspaces', {
    headers: { Authorization: `Bearer ${await tokenFor(request, email)}` },
  });
  if (!response.ok()) throw new Error('Cannot list workspaces.');
  const rows: unknown = await response.json();
  if (Array.isArray(rows)) {
    const items: unknown[] = rows;
    for (const row of items) {
      if (
        row &&
        typeof row === 'object' &&
        'slug' in row &&
        row.slug === slug &&
        'workspaceId' in row &&
        typeof row.workspaceId === 'string'
      )
        return row.workspaceId;
    }
  }
  throw new Error('Missing seeded workspace.');
}
export async function removeMember(
  request: APIRequestContext,
  email: string,
  workspaceId: string,
  userId: string,
) {
  const response = await request.delete(
    'http://127.0.0.1:8080/v1/workspaces/' + workspaceId + '/members/' + userId,
    { headers: { Authorization: 'Bearer ' + (await tokenFor(request, email)) } },
  );
  expect(response.status()).toBe(204);
}
