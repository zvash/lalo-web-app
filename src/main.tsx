// SECURITY: this import MUST stay first. It removes the invitation token from the URL
// before any other code runs (TRD section 10.5).
import '@/app/boot/invite-fragment-guard';
import { initialOidcCallback } from '@/app/boot/oidc-callback-guard';
import '@/styles/app.css';
import { forgetLastWorkspace } from '@/features/workspaces';
import { createApiClient, ErrorCodes, isApiError, searchGate } from '@/shared/api';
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
import { drafts } from '@/shared/lib/drafts';
import { notifications } from '@/shared/lib/notifications';
import { NotificationArea } from '@/shared/ui';
import { initI18n } from '@/shared/i18n';
import {
  createConversationExit,
  exitGroup,
  type ConversationExitDeps,
} from './app/conversation-exit';
import { createRealtimeHandle } from '@/app/realtime/realtime-handle';
import { reportError } from '@/shared/lib/report-error';
import { installTimelineLru } from '@/features/timeline';

/**
 * Boot sequence (TRD section 4.3):
 * 1. Remove the invitation token from the URL (first import above).
 * 2. Remove retired keys.
 * 3. Load and check /config.json, then start i18n.
 * 4. Restore authentication and render the router.
 */
async function start(): Promise<void> {
  const container = document.getElementById('root');
  if (container === null) throw new Error('The page has no #root element.');
  const root = createRoot(container);

  removeRetiredKeys();

  let config: RuntimeConfig;
  try {
    config = await loadRuntimeConfig();
  } catch (error) {
    console.error('Configuration error', error instanceof Error ? error.name : typeof error);
    const i18n = initI18n();
    document.title = i18n.t('error.configTitle');
    root.render(<ConfigErrorScreen />);
    return;
  }

  const i18n = initI18n(config.productName);
  document.title = i18n.t('app.name');

  let onApiError: (error: unknown, key: readonly unknown[] | undefined) => void = () => undefined;
  const queryClient = createQueryClient({
    onError: (error, key) => {
      onApiError(error, key);
    },
  });

  installTimelineLru(queryClient);
  if (config.features.testHooks) installTestHooks(queryClient);
  const auth = createBrowserAuthSession(config);
  const api = createApiClient({ baseUrl: config.apiBaseUrl, tokens: auth });
  const router = createAppRouter(config, { auth, callback: initialOidcCallback });

  const { onApiError: handleAccessLoss, exit } = createOrgExit({
    queryClient,
    currentPath: () => router.state.location.pathname,
    navigate: (to) => router.navigate(to, { replace: true }),
    notify: (notice) => {
      notifications.notify(notice);
    },
    forgetLastWorkspace,
  });
  const conversationDeps: ConversationExitDeps = {
    queryClient,
    currentPath: () => router.state.location.pathname,
    navigate: (to) => router.navigate(to, { replace: true }),
    notify: (notice) => {
      notifications.notify(notice);
    },
  };
  const conversationExit = createConversationExit(conversationDeps);
  onApiError = (error, key) => {
    void handleAccessLoss(error, key);
    void conversationExit(error, key);
  };

  // F5 (TRD 7.8): the real-time feature loads as its own chunk on the first start() (Q14).
  const realtime = createRealtimeHandle(async () => {
    const { createRealtime } = await import('@/features/realtime');
    return createRealtime({
      api,
      client: queryClient,
      realtimeUrl: config.realtimeUrl,
      leaveWorkspace: (workspaceId, reason, previous) => {
        void exit(workspaceId, reason === 'left' ? 'LEFT' : 'NOT_A_MEMBER', previous?.orgId); // ID-11, Q6. rtl-check-ignore: a contract value
      },
      leaveConversation: (workspaceId, conversationId, reason) =>
        exitGroup(conversationDeps, workspaceId, conversationId, reason),
      endSession: () => {
        auth.endSession('revoked'); // ID-12 and close 4001 (TRD 7.2.5)
      },
      reportError: (error) => {
        // The global cache hooks already handled these exits and displayed their notices.
        if (
          isApiError(error) &&
          (error.is(ErrorCodes.CONVERSATION_NOT_FOUND) ||
            error.is(ErrorCodes.NOT_A_MEMBER) ||
            error.is(ErrorCodes.ORGANIZATION_NOT_FOUND))
        )
          return;
        reportError(error, 'realtime');
      },
    });
  });
  // TRD 7.2.5: step 1 stops real time, step 2 clears the cache. Teardowns run in registration order.
  auth.onTeardown(() => {
    realtime.stop();
  });
  auth.onTeardown(() => {
    void queryClient.cancelQueries();
    queryClient.clear();
    notifications.clear();
    drafts.clear(); // F7: the re-sign-in draft was read before this (TRD 7.2.5)
    searchGate.clear(); // F8: the next person has their own search limit
  });
  auth.start(); // storage watch, wake events; refreshes at once if the stored token is due

  root.render(
    <StrictMode>
      <RootErrorBoundary>
        <AppProviders
          exit={exit}
          exitGroup={(workspaceId, conversationId, reason) =>
            exitGroup(conversationDeps, workspaceId, conversationId, reason)
          }
          realtime={realtime}
          config={config}
          queryClient={queryClient}
          auth={auth}
          api={api}
        >
          <RouterProvider router={router} />
          <NotificationArea />
        </AppProviders>
      </RootErrorBoundary>
    </StrictMode>,
  );
}
void start();
