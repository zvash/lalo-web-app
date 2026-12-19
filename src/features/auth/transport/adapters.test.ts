import { OidcClient } from 'oidc-client-ts';
import { createOidcProtocol } from './oidc-protocol';
import { it, expect, vi } from 'vitest';
import { oidcStateStore } from '@/shared/lib/storage';
import { AuthUnavailableError } from '../model/ports';
import { createWebLocks } from './web-locks';
import { toStateStore } from './oidc-state-store';
it('ID-02: stores and consumes OIDC state under the prefix', async () => {
  const store = toStateStore(oidcStateStore);
  await store.set('key', 'data');
  expect(await store.getAllKeys()).toContain('key');
  expect(await store.get('key')).toBe('data');
  expect(await store.remove('key')).toBe('data');
  expect(await store.get('key')).toBeNull();
});
it('ID-03: turns lock timeouts into temporary failures', async () => {
  vi.stubGlobal('navigator', {
    locks: { request: vi.fn().mockRejectedValue(new DOMException('', 'TimeoutError')) },
  });
  try {
    await expect(createWebLocks().withLock('lock', vi.fn())).rejects.toThrow(AuthUnavailableError);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('Q1: the sign-in URL has no ui_locales', async () => {
  const origin = 'https://app.test';
  const protocol = createOidcProtocol(
    {
      authority: 'https://provider.test',
      clientId: 'web',
      redirectPath: '/callback',
      postLogoutRedirectPath: '/signed-out',
      scope: 'openid profile email',
    },
    origin,
    oidcStateStore,
  );
  const request = vi
    .spyOn(OidcClient.prototype, 'createSigninRequest')
    .mockRejectedValue(new Error('Stop before discovery'));
  try {
    await expect(protocol.createSignInUrl({ mode: 'signIn', returnTo: '/' })).rejects.toThrow(
      'Stop before discovery',
    );
    expect(request.mock.calls[0]?.[0]).not.toHaveProperty('ui_locales');
  } finally {
    request.mockRestore();
  }
});
