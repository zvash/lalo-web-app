import type { Me } from './models';
import { describe, expectTypeOf, expect, it, vi } from 'vitest';
import { createApiClient, unwrap, unwrapModel, unwrapPage } from './client';
import { ApiError } from './problem';

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('createApiClient', () => {
  it('ID-09: sends the bearer token and returns typed data', async () => {
    const fetch = vi.fn((request: Request) => {
      expect(request.headers.get('Authorization')).toBe('Bearer token-1');
      expect(new URL(request.url).pathname).toBe('/v1/me');
      return Promise.resolve(jsonResponse(200, { userId: 'u1', displayName: 'Ines' }));
    });
    const client = createApiClient({
      baseUrl: 'http://127.0.0.1:3000/',
      fetch,
      tokens: {
        forceRefresh: vi.fn(),
        onUnauthorized: vi.fn(),
        getAccessToken: () => Promise.resolve('token-1'),
      },
    });
    const me = await unwrap(client.GET('/v1/me'));
    expect(me.displayName).toBe('Ines');
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('ORG-06: never sends a token to the public invitation preview', async () => {
    const fetch = vi.fn((request: Request) => {
      expect(request.headers.has('Authorization')).toBe(false);
      return Promise.resolve(
        jsonResponse(200, { organizationName: 'Acme', inviterName: 'Olivia', expiresAt: '' }),
      );
    });
    const client = createApiClient({
      baseUrl: '/',
      fetch,
      tokens: {
        forceRefresh: vi.fn(),
        onUnauthorized: vi.fn(),
        getAccessToken: () => Promise.resolve('token-1'),
      },
    });
    await unwrap(
      client.GET('/v1/invitations/{token}', { params: { path: { token: 'x'.repeat(43) } } }),
    );
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('throws ApiError with the problem code', async () => {
    const client = createApiClient({
      baseUrl: '/',
      fetch: () =>
        Promise.resolve(
          jsonResponse(403, { code: 'NOT_A_MEMBER', title: 'You are no longer a member.' }),
        ),
    });
    const call = unwrap(
      client.GET('/v1/orgs/{orgId}', {
        params: { path: { orgId: crypto.randomUUID() } },
      }),
    );
    await expect(call).rejects.toBeInstanceOf(ApiError);
    await expect(call).rejects.toMatchObject({ status: 403, code: 'NOT_A_MEMBER' });
  });

  it('turns a failed fetch into a network ApiError', async () => {
    const client = createApiClient({
      baseUrl: '/',
      fetch: () => Promise.reject(new TypeError('Failed to fetch')),
    });
    await expect(unwrap(client.GET('/v1/me'))).rejects.toMatchObject({ status: 0 });
  });
});
function retryFixture(status = 200) {
  const tokens = {
    getAccessToken: vi.fn<() => Promise<string | null>>().mockResolvedValue('t1'),
    forceRefresh: vi.fn().mockResolvedValue('t2'),
    onUnauthorized: vi.fn(),
  };
  const fetch = vi
    .fn<(request: Request) => Promise<Response>>()
    .mockResolvedValueOnce(jsonResponse(401, {}))
    .mockResolvedValue(jsonResponse(status, { displayName: 'Test' }));
  return { tokens, fetch, client: createApiClient({ baseUrl: '/', tokens, fetch }) };
}
it('ID-03: a 401 refreshes once and retries once with the new token', async () => {
  const { client, tokens, fetch } = retryFixture();
  expect((await unwrap(client.GET('/v1/me'))).displayName).toBe('Test');
  expect(tokens.forceRefresh).toHaveBeenCalledWith('t1');
  expect(fetch.mock.calls.map(([r]) => r.headers.get('Authorization'))).toEqual([
    'Bearer t1',
    'Bearer t2',
  ]);
});
it('ID-03: retries with identical body and Idempotency-Key', async () => {
  const { client, fetch } = retryFixture(201);
  const key = crypto.randomUUID();
  const body = { name: 'Test', slug: 'test' };
  await unwrap(client.POST('/v1/orgs', { params: { header: { 'Idempotency-Key': key } }, body }));
  expect(fetch).toHaveBeenCalledTimes(2);
  for (const [request] of fetch.mock.calls) {
    expect(request.headers.get('Idempotency-Key')).toBe(key);
    expect(await request.json()).toEqual(body);
  }
});
it('ID-12: a second 401 ends the session and returns the 401', async () => {
  const { client, tokens, fetch } = retryFixture(401);
  await expect(unwrap(client.GET('/v1/me'))).rejects.toMatchObject({ status: 401 });
  expect(tokens.onUnauthorized).toHaveBeenCalledWith('t2');
  expect(fetch).toHaveBeenCalledTimes(2);
});
it.each([401, 403])(
  'ID-09: skips retries for anonymous 401 or forbidden 403 (%i)',
  async (status) => {
    const { tokens, client, fetch } = retryFixture();
    if (status === 401) tokens.getAccessToken.mockResolvedValue(null);
    fetch.mockReset().mockResolvedValue(jsonResponse(status, {}));
    await client.GET('/v1/me');
    expect(tokens.forceRefresh).not.toHaveBeenCalled();
  },
);
it('ID-03: reports unavailable authentication as a network failure', async () => {
  const { tokens, client } = retryFixture();
  tokens.getAccessToken.mockRejectedValue(new Error());
  await expect(unwrap(client.GET('/v1/me'))).rejects.toMatchObject({ status: 0 });
});
it('ID-03: unwrapModel returns the data typed as the model', async () => {
  const { client } = retryFixture();
  const me = await unwrapModel<Me>(client.GET('/v1/me'));
  expectTypeOf(me).toEqualTypeOf<Me>();
  expect(me.displayName).toBe('Test');
});
it('ID-09: does not retry as a different user', async () => {
  const { fetch, tokens } = retryFixture();
  let owner = 1;
  const client = createApiClient({
    baseUrl: '/',
    fetch,
    tokens: {
      ...tokens,
      getSnapshot: () => owner,
      forceRefresh: () => {
        owner++;
        return Promise.resolve('other');
      },
    },
  });
  expect((await client.GET('/v1/me')).response.status).toBe(401);
  expect(fetch).toHaveBeenCalledOnce();
});

it('TRD 7.3: unwrapPage returns items and null for a missing cursor', async () => {
  const items = [{ id: 'one' }];
  expect(await unwrapPage(Promise.resolve({ data: { items }, response: new Response() }))).toEqual({
    items,
    nextCursor: null,
  });
});
