import { it, expect, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createStorageHub } from '@/test/fakes/memory-storage';
import { FakeLocks } from '@/test/fakes/fake-locks';
import { FakeOidcProtocol } from '@/test/fakes/fake-oidc-protocol';
import { localStore, sessionStore } from '@/shared/lib/storage';
import { AuthSession, AuthSessionProvider } from '@/features/auth';
import { initI18n } from '@/shared/i18n';
import { parseRuntimeConfig, RuntimeConfigProvider } from '@/shared/config';
import config from '../../../public/config.json';
import { RootLayout } from './RootLayout';
import en from '@/shared/i18n/locales/en.json';
it('ID-03: gates protected routes and keeps the callback available after session end', async () => {
  initI18n();
  const hub = createStorageHub();
  const protocol = new FakeOidcProtocol();
  const session = new AuthSession({
    protocol,
    tokens: hub.tab(),
    locks: new FakeLocks(),
    invites: localStore,
    reauth: sessionStore,
    signedOutPath: '/signed-out',
    browser: {
      navigate: vi.fn(),
      currentPath: () => '/',
      isOnline: () => true,
      onWake: vi.fn(),
      submitSignOut: vi.fn(),
    },
  });
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <RootLayout />,
        children: ['private', 'public', 'callback'].map((access) => ({
          path: access,
          handle: { access },
          element: <p>{access}</p>,
        })),
      },
    ],
    { initialEntries: ['/private?q=1'] },
  );
  render(
    <RuntimeConfigProvider config={parseRuntimeConfig(config)}>
      <AuthSessionProvider session={session}>
        <RouterProvider router={router} />
      </AuthSessionProvider>
    </RuntimeConfigProvider>,
  );
  async function click(name: string) {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name }));
      await Promise.resolve();
    });
  }
  await click(en.home.signIn);
  await click(en.home.createAccount);
  expect(protocol.signInUrls).toEqual([
    { mode: 'signIn', returnTo: '/private?q=1' },
    { mode: 'signUp', returnTo: '/private?q=1' },
  ]);
  await act(async () => {
    await router.navigate('/public?q=secret');
  });
  expect(screen.getByText('public')).toBeVisible();
  await act(async () => {
    await session.completeSignIn('test');
    session.endSession('revoked');
  });
  expect(screen.getByText(en.auth.sessionEnded.title)).toBeVisible();
  await click(en.home.signIn);
  expect(protocol.signInUrls.at(-1)?.returnTo).toBe('/public'); // no query: another person may sign in (F8 D-23)
  await act(async () => {
    await router.navigate('/callback');
  });
  expect(screen.getByText('callback')).toBeVisible();
});
