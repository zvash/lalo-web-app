import { AppShell } from '../shell/AppShell';
import { FindPeople } from '../shell/FindPeople';
import { OrgNav } from '../shell/OrgNav';
import { UserMenu } from '../shell/UserMenu';
import { useRouteFocus } from '../shell/use-route-focus';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useLocation, Outlet, useParams } from 'react-router';
import { OrgSwitcher, accessLossOf, orgQuery, rememberLastOrg } from '@/features/organizations';
import { meQuery } from '@/features/profile';
import { isApiError, useApiClient } from '@/shared/api';
import { isUuid } from '@/shared/lib/ids';
import { FeatureErrorBoundary, InlineError } from '@/shared/ui';
import { LoadingScreen } from './LoadingScreen';
import { NotFoundPage } from './NotFoundPage';
import { ConversationList } from '@/features/conversations';
import { NewGroupButton } from '@/features/groups';
import { usePendingSendsGuard } from '../shell/use-pending-sends-guard';
import { useConversationKeys } from '../shell/use-conversation-keys';
import { RealtimeBanner } from '../realtime/RealtimeBanner';

export function OrgLayout() {
  const { orgId = '' } = useParams();
  if (!isUuid(orgId)) return <NotFoundPage />; // no request for /o/not-an-id
  // key: another organization starts with fresh UI state (open switcher, form input) (C8)
  return <OrgArea key={orgId} orgId={orgId} />;
}

function OrgArea({ orgId }: { orgId: string }) {
  usePendingSendsGuard();
  useConversationKeys(orgId);
  const location = useLocation();
  const shellRef = useRef<HTMLDivElement>(null);
  useRouteFocus(shellRef, location.pathname);
  const api = useApiClient();
  const me = useQuery(meQuery(api)).data;
  const org = useQuery(orgQuery(api, orgId));
  const userId = me?.userId;
  useEffect(() => {
    // Remember only an organization that loaded: then the person is a member (Q4).
    if (org.isSuccess && userId !== undefined) rememberLastOrg({ userId, orgId });
  }, [org.isSuccess, userId, orgId]);

  if (org.isPending) return <LoadingScreen />;
  if (org.isError) {
    // Access loss: the global handler is already leaving this page (Step 5.2).
    if (accessLossOf(isApiError(org.error) ? org.error : null, orgId) !== null)
      return <LoadingScreen />;
    return (
      <InlineError
        error={org.error}
        onRetry={() => {
          void org.refetch();
        }}
      />
    );
  }
  return (
    <div ref={shellRef} className="contents">
      <AppShell
        sidebar={
          <FeatureErrorBoundary area="sidebar" resetKey={location.pathname}>
            <OrgSwitcher orgId={orgId} />
            {userId && <FindPeople orgId={orgId} meId={userId} />}
            {userId && (
              <ConversationList
                workspaceId={orgId}
                meId={userId}
                groupAction={<NewGroupButton workspaceId={orgId} meId={userId} />}
              />
            )}
            <OrgNav orgId={orgId} role={org.data.role} />
            <UserMenu org={org.data} />
          </FeatureErrorBoundary>
        }
        connectionStatus={<RealtimeBanner />}
      >
        <FeatureErrorBoundary area="main" resetKey={location.pathname}>
          <Outlet />
        </FeatureErrorBoundary>
      </AppShell>
    </div>
  );
}
