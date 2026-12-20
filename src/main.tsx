// SECURITY: this import MUST stay first. It removes the invitation token from the URL
// before any other code runs (TRD section 10.5).
import '@/app/boot/invite-fragment-guard';
import { initialOidcCallback } from '@/app/boot/oidc-callback-guard';
import '@/styles/app.css';

import { forgetLastOrg } from '@/features/organizations';
import { createApiClient } from '@/shared/api';
import { createBrowserAuthSession } from '@/features/auth';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { ConfigErrorScreen, RootErrorBoundary } from '@/app/errors/ErrorScreens';
import { AppProviders } from '@/app/providers/AppProviders';
import { installTestHooks } from '@/app/test-hooks';
import { createOrgExit } from '@/app/access-loss';
import { createQueryClient } from '@/app/query-client';
import { createAppRouter } from '@/app/router';
import { loadRuntimeConfig, type RuntimeConfig } from '@/shared/config';
import { removeRetiredKeys } from '@/shared/lib/storage';
import { notifications } from '@/shared/lib/notifications';
import { NotificationArea } from '@/shared/ui';
import { initI18n } from '@/shared/i18n';

/**
 * Boot sequence (TRD section 4.3):
 * 1. Remove the invitation token from the URL (first import above).
 * 2. Remove retired keys and start i18n in English.
 * 3. Load and check /config.json.
 * 4. Restore authentication and render the router.
 */
async function start(): Promise<void> {
  const container = document.getElementById('root');
  if (container === null) throw new Error('The page has no #root element.');
  const root = createRoot(container);

  removeRetiredKeys();
  initI18n();

  let config: RuntimeConfig;
  try {
    config = await loadRuntimeConfig();
  } catch (error) {
    console.error('Configuration error', error instanceof Error ? error.name : typeof error);
    root.render(<ConfigErrorScreen />);
    return;
  }

  let onApiError: (error: unknown, key: readonly unknown[] | undefined) => void = () => undefined;
  const queryClient = createQueryClient({
    onError: (error, key) => {
      onApiError(error, key);
    },
  });

  installTimelineLru(queryClient);
  if (config.features.testHooks) installTestHooks(queryClient);
  const auth = createBrowserAuthSession(config);
  // TRD 7.2.5 step 2. F5 registers "stop the RealtimeClient" BEFORE this line.
  auth.onTeardown(() => {
    void queryClient.cancelQueries();
    queryClient.clear();
    notifications.clear();
  });
  auth.start(); // storage watch, wake events; refreshes at once if the stored token is due
  const api = createApiClient({ baseUrl: config.apiBaseUrl, tokens: auth });
  const router = createAppRouter(config, { auth, callback: initialOidcCallback });

  const { onApiError: handleAccessLoss, exit } = createOrgExit({
    queryClient,
    currentPath: () => router.state.location.pathname,
    navigate: (to) => router.navigate(to, { replace: true }),
    notify: (notice) => {
      notifications.notify(notice);
    },
    forgetLastOrg,
  });
  const conversationExit = createConversationExit({
    queryClient,
    currentPath: () => router.state.location.pathname,
    navigate: (to) => router.navigate(to, { replace: true }),
    notify: (notice) => notifications.notify(notice),
  });
  onApiError = (error, key) => {
    void handleAccessLoss(error, key);
    void conversationExit(error, key);
  };

  root.render(
    <StrictMode>
      <RootErrorBoundary>
        <AppProviders exit={exit} config={config} queryClient={queryClient} auth={auth} api={api}>
          <RouterProvider router={router} />
          <NotificationArea />
        </AppProviders>
      </RootErrorBoundary>
    </StrictMode>,
  );
}
void start();

import { createConversationExit } from './app/conversation-exit';
import { installTimelineLru } from '@/features/timeline';
