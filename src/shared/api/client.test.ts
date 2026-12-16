import { describe, expect, it, vi } from 'vitest';
import { createApiClient, unwrap } from './client';
import { ApiError } from './problem';

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('createApiClient', () => {
  it('sends the bearer token and returns typed data', async () => {
    const fetch = vi.fn((request: Request) => {
      expect(request.headers.get('Authorization')).toBe('Bearer token-1');
      expect(new URL(request.url).pathname).toBe('/v1/me');
      return Promise.resolve(jsonResponse(200, { userId: 'u1', displayName: 'Ines' }));
    });
    const client = createApiClient({
      baseUrl: 'http://127.0.0.1:3000/',
      fetch,
      tokens: { getAccessToken: () => Promise.resolve('token-1') },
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
      tokens: { getAccessToken: () => Promise.resolve('token-1') },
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
      client.GET('/v1/orgs/{orgId}', { params: { path: { orgId: crypto.randomUUID() } } }),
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
