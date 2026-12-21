import { OrgExitContext, type OrgExit } from '../org-exit';
import { GroupExitContext, type ExitGroup } from '../conversation-exit';
import { RealtimeContext, type RealtimeHandle } from '../realtime/realtime-handle';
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
  exitGroup,
  realtime,
  api,
  config,
  queryClient,
  children,
}: {
  auth: AuthSession;
  exit: OrgExit;
  /** F6: the group exit for pages (leave a group, Q18). */
  exitGroup: ExitGroup;
  realtime: RealtimeHandle;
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
            <OrgExitContext value={exit}>
              <GroupExitContext value={exitGroup}>
                <RealtimeContext value={realtime}>{children}</RealtimeContext>
              </GroupExitContext>
            </OrgExitContext>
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
