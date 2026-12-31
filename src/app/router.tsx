import { publicRoute, type RouteHandle } from './routes/route-access';
import { callbackLoader } from './routes/callback-loader';
import { CallbackPage, CallbackPendingPage } from './routes/CallbackPage';
import { SignedOutPage } from '@/features/auth';
import { createBrowserRouter, type RouteObject } from 'react-router';
import type { RuntimeConfig } from '@/shared/config';
import { RouteErrorPage } from './errors/ErrorScreens';
import { ORG_HOME_ROUTE_ID } from './shell/panes';
import { RootLayout } from './routes/RootLayout';

/**
 * Route table (TRD section 8.1). URLs use IDs, not slugs: an Owner can change the slug
 * (PRD ORG-02), and links must keep working. Planned routes:
 *
 *   /callback                       OIDC redirect (F1)
 *   /signed-out                     after sign-out or session end (F1)
 *   /invite                         invitation preview and accept (F3); fragment = token
 *   /w/:workspaceId                       organization home (F2)
 *   /w/:workspaceId/c/:conversationId     conversation; ?seq=<n> opens near a message (F4, F8)
 *   /w/:workspaceId/members
 *   /o/:orgId/invitations | settings   (F2, F3, F9)
 *   /w/:workspaceId/search?q=             message search (F8)
 *   /settings/profile               own profile (F2)
 */
export function createAppRouter(config: RuntimeConfig, deps: Parameters<typeof callbackLoader>[0]) {
  const devRoutes: RouteObject[] = config.features.devPreview
    ? [
        {
          path: 'dev/preview',
          handle: publicRoute,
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
        {
          index: true,
          lazy: async () => ({ Component: (await import('./routes/RootRedirect')).RootRedirect }),
        },
        {
          path: 'orgs/new',
          lazy: async () => ({
            Component: (await import('./routes/CreateOrganizationPage')).CreateOrganizationPage,
          }),
        },
        {
          path: 'settings/profile',
          lazy: async () => ({ Component: (await import('./routes/ProfilePage')).ProfilePage }),
        },
        {
          path: 'workspaces',
          lazy: async () => ({ Component: (await import('./routes/OrgsPage')).OrgsPage }),
        },
        {
          path: 'w/:workspaceId',
          lazy: async () => ({
            Component: (await import('./routes/WorkspaceLayout')).WorkspaceLayout,
          }),
          children: [
            {
              index: true,
              id: ORG_HOME_ROUTE_ID,
              lazy: async () => ({ Component: (await import('./routes/OrgHomePage')).OrgHomePage }),
            },
            {
              path: 'c/:conversationId',
              lazy: async () => ({
                Component: (await import('./routes/ConversationPage')).ConversationPage,
              }),
            },
            {
              path: 'members',
              lazy: async () => ({ Component: (await import('./routes/MembersPage')).MembersPage }),
            },
            {
              path: 'search',
              lazy: async () => ({ Component: (await import('./routes/SearchPage')).SearchPage }),
            },
          ],
        },
        {
          path: 'o/:orgId',
          lazy: async () => ({
            Component: (await import('./routes/WorkspaceLayout')).WorkspaceLayout,
          }),
          children: [
            {
              path: 'invitations',
              lazy: async () => ({
                Component: (await import('./routes/InvitationsPage')).InvitationsPage,
              }),
            },
            {
              path: 'settings',
              lazy: async () => ({
                Component: (await import('./routes/OrgSettingsPage')).OrgSettingsPage,
              }),
            },
          ],
        },

        {
          path: 'callback',
          handle: { access: 'callback' } satisfies RouteHandle,
          loader: callbackLoader(deps),
          HydrateFallback: CallbackPendingPage, // "Signing you in…" while the first load runs the loader
          element: <CallbackPage />,
        },
        { path: 'signed-out', handle: publicRoute, element: <SignedOutPage /> },
        {
          path: 'invite',
          handle: publicRoute,
          lazy: async () => ({ Component: (await import('./routes/InvitePage')).InvitePage }),
        },
        ...devRoutes, // each with handle: publicRoute
        {
          path: '*',
          handle: publicRoute,
          lazy: async () => ({ Component: (await import('./routes/NotFoundPage')).NotFoundPage }),
        },
      ],
    },
  ]);
}
