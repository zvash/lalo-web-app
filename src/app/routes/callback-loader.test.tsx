import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { initI18n } from '@/shared/i18n';
import { drafts } from '@/shared/lib/drafts';
import { callbackLoader } from './callback-loader';
import { CallbackPage } from './CallbackPage';
import { accessOf, publicRoute } from './route-access';
const auth = {
  getSnapshot: () => ({ status: 'signedOut' as const, userId: null, endReason: null }),
  completeSignIn: vi.fn().mockResolvedValue('/w/1'),
  takeRestoredDraft: vi.fn(() => null),
};
it('ID-03: only explicit public and callback routes bypass sign-in', () => {
  expect(accessOf([publicRoute, undefined])).toBe('signedIn');
  expect(accessOf([publicRoute])).toBe('public');
  expect(accessOf([{ access: 'callback' }])).toBe('callback');
});
it('ID-03: exchanges once and replaces the callback route', async () => {
  const loader = callbackLoader({ auth, callback: { kind: 'captured', url: 'callback' } });
  const router = createMemoryRouter(
    [
      { path: '/callback', loader, hydrateFallbackElement: <span />, element: <CallbackPage /> },
      { path: '/w/1', element: <p>ok</p> },
    ],
    { initialEntries: ['/callback'] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByText('ok');
  expect(router.state.historyAction).toBe('REPLACE');
  await loader();
  expect(auth.completeSignIn).toHaveBeenCalledOnce();
});
it('TRD 7.2.5: the draft that waited for the sign-in goes back to its conversation', async () => {
  const takeRestoredDraft = vi.fn(() => ({
    workspaceId: 'o',
    conversationId: 'c',
    text: '**half**',
  }));
  await callbackLoader({
    auth: { ...auth, takeRestoredDraft },
    callback: { kind: 'captured', url: 'callback' },
  })();
  expect(drafts.get('o', 'c')).toBe('**half**');
  drafts.clear();
});
it('ID-03: shows a failure for a missing callback', async () => {
  initI18n();
  const router = createMemoryRouter(
    [
      {
        path: '/callback',
        loader: callbackLoader({ auth, callback: { kind: 'none' } }),
        hydrateFallbackElement: <span />,
        element: <CallbackPage />,
      },
    ],
    { initialEntries: ['/callback'] },
  );
  render(<RouterProvider router={router} />);
  expect(await screen.findByRole('heading')).toHaveTextContent('Sign-in did not finish');
});
