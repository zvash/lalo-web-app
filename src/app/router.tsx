import { createBrowserRouter, type RouteObject } from 'react-router';
import type { RuntimeConfig } from '@/shared/config';
import { RouteErrorPage } from './errors/ErrorScreens';
import { HomePage } from './routes/HomePage';
import { InvitePage } from './routes/InvitePage';
import { NotFoundPage } from './routes/NotFoundPage';
import { RootLayout } from './routes/RootLayout';

/**
 * Route table (TRD section 8.1). URLs use IDs, not slugs: an Owner can change the slug
 * (PRD ORG-02), and links must keep working. Planned routes:
 *
 *   /callback                       OIDC redirect (F1)
 *   /signed-out                     after sign-out or session end (F1)
 *   /invite                         invitation preview and accept (F3); fragment = token
 *   /o/:orgId                       organization home (F2)
 *   /o/:orgId/c/:conversationId     conversation; ?seq=<n> opens near a message (F4, F8)
 *   /o/:orgId/members | invitations | settings | audit-log   (F2, F3, F9)
 *   /o/:orgId/search?q=             message search (F8)
 *   /settings/profile               own profile (F2)
 */
export function createAppRouter(config: RuntimeConfig) {
  const devRoutes: RouteObject[] = config.features.devPreview
    ? [
        {
          path: 'dev/preview',
          lazy: async () => {
            const { ShellPreviewPage } = await import('./routes/ShellPreviewPage');
            return { Component: ShellPreviewPage };
          },
        },
      ]
    : [];

  return createBrowserRouter([
    {
      path: '/',
      element: <RootLayout />,
      errorElement: <RouteErrorPage />,
      children: [
        { index: true, element: <HomePage /> },
        { path: 'invite', element: <InvitePage /> },
        ...devRoutes,
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ]);
}
