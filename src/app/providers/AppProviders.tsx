import { OrgExitContext, type OrgExit } from '../org-exit';
import { AuthSessionProvider, type AuthSession } from '@/features/auth';
import { ApiClientProvider, type LaloApiClient } from '@/shared/api';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { lazy, Suspense, type ReactNode } from 'react';
import { RuntimeConfigProvider, type RuntimeConfig } from '@/shared/config';

// The devtools are loaded only in development builds; production bundles do not contain them.
const ReactQueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-query-devtools').then((m) => ({ default: m.ReactQueryDevtools })),
    )
  : null;

export function AppProviders({
  auth,
  exit,
  api,
  config,
  queryClient,
  children,
}: {
  auth: AuthSession;
  exit: OrgExit;
  api: LaloApiClient;
  config: RuntimeConfig;
  queryClient: QueryClient;
  children: ReactNode;
}) {
  return (
    <RuntimeConfigProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <AuthSessionProvider session={auth}>
          <ApiClientProvider client={api}>
            <OrgExitContext value={exit}>{children}</OrgExitContext>
          </ApiClientProvider>
        </AuthSessionProvider>
        {ReactQueryDevtools && (
          <Suspense fallback={null}>
            <ReactQueryDevtools buttonPosition="bottom-left" />
          </Suspense>
        )}
      </QueryClientProvider>
    </RuntimeConfigProvider>
  );
}
