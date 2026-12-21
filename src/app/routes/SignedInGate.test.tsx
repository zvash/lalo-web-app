import { afterEach, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { QueryClient } from '@tanstack/react-query';
import { createApiClient } from '@/shared/api';
import { createBrowserAuthSession } from '@/features/auth';
import { initI18n } from '@/shared/i18n';
import { parseRuntimeConfig } from '@/shared/config';
import local from '../../../public/config.json';
import { SignedInGate } from './SignedInGate';
import { AppProviders } from '../providers/AppProviders';
import { RouteErrorPage } from '../errors/ErrorScreens';
import en from '@/shared/i18n/locales/en.json';
import { inertRealtime } from '@/test/realtime';
it.each([
  [403, 'EMAIL_NOT_VERIFIED', en.auth.emailNotVerified.title],
  [409, 'PROFILE_EMAIL_CONFLICT', en.auth.profileConflict.title],
  [404, 'NOT_FOUND', en.error.title],
] as const)('USR-01: routes %i %s to the correct screen', async (status, code, title) => {
  initI18n();
  const config = parseRuntimeConfig(local);
  const auth = createBrowserAuthSession(config);
  const traceId = 'b'.repeat(32);
  const api = createApiClient({
    baseUrl: '/',
    fetch: () => Promise.resolve(Response.json({ code, status, traceId }, { status })),
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([
    { path: '/', element: <SignedInGate>home</SignedInGate>, errorElement: <RouteErrorPage /> },
  ]);
  const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  render(
    <AppProviders
      exit={() => Promise.resolve()}
      exitGroup={() => Promise.resolve()}
      realtime={inertRealtime()}
      config={config}
      api={api}
      auth={auth}
      queryClient={queryClient}
    >
      <RouterProvider router={router} />
    </AppProviders>,
  );
  expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true');
  expect(await screen.findByRole('heading', { name: title })).toBeVisible();
  if (status === 404) expect(screen.getByText(new RegExp(traceId))).toBeVisible();
  else expect(errors).not.toHaveBeenCalled();
});
afterEach(() => {
  vi.restoreAllMocks();
});
