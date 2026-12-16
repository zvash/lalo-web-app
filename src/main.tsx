// SECURITY: this import MUST stay first. It removes the invitation token from the URL
// before any other code runs (TRD section 10.5).
import '@/app/boot/invite-fragment-guard';
import '@/styles/app.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { ConfigErrorScreen, RootErrorBoundary } from '@/app/errors/ErrorScreens';
import { AppProviders } from '@/app/providers/AppProviders';
import { createQueryClient } from '@/app/query-client';
import { createAppRouter } from '@/app/router';
import { loadRuntimeConfig, type RuntimeConfig } from '@/shared/config';
import { initI18n, initialUiLocale } from '@/shared/i18n';

/**
 * Boot sequence (TRD section 4.3):
 * 1. Remove the invitation token from the URL (first import above).
 * 2. Start i18n with the stored or browser language, and set <html lang dir>.
 * 3. Load and check /config.json.
 * 4. Render. Milestone F1 adds: restore the auth session, then start the real-time client.
 */
async function start(): Promise<void> {
  const container = document.getElementById('root');
  if (container === null) throw new Error('The page has no #root element.');
  const root = createRoot(container);

  initI18n(initialUiLocale());

  let config: RuntimeConfig;
  try {
    config = await loadRuntimeConfig();
  } catch (error) {
    console.error('Configuration error', error instanceof Error ? error.name : typeof error);
    root.render(<ConfigErrorScreen />);
    return;
  }

  const router = createAppRouter(config);
  const queryClient = createQueryClient();

  root.render(
    <StrictMode>
      <RootErrorBoundary>
        <AppProviders config={config} queryClient={queryClient}>
          <RouterProvider router={router} />
        </AppProviders>
      </RootErrorBoundary>
    </StrictMode>,
  );
}

void start();
