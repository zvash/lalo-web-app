import { useWorkspace, OrgSwitcher, rememberLastWorkspace } from '@/features/workspaces';
import { useOrgExit } from '../org-exit';
import { AppShell } from '../shell/AppShell';
import { FindPeople } from '../shell/FindPeople';
import { OrgNav } from '../shell/OrgNav';
import { UserMenu } from '../shell/UserMenu';
import { useRouteFocus } from '../shell/use-route-focus';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useLocation, Outlet, useParams } from 'react-router';
import { accessLossOf, orgQuery } from '@/features/organizations';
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

export function WorkspaceLayout() {
  const { orgId, workspaceId } = useParams();
  if (!isUuid(workspaceId ?? orgId ?? '')) return <NotFoundPage />;
  return <ResolvedArea />;
}
function Missing({ id }: { id: string }) {
  const exit = useOrgExit();
  useEffect(() => {
    void exit(id, 'ORGANIZATION_NOT_FOUND');
  }, [id, exit]);
  return <LoadingScreen />;
}
function ResolvedArea() {
  const workspace = useWorkspace();
  const { workspaceId } = useParams();
  if (workspace.isPending) return <LoadingScreen />;
  if (workspace.isError)
    return <InlineError error={workspace.error} onRetry={() => void workspace.refetch()} />;
  if (!workspace.data) return workspaceId ? <Missing id={workspaceId} /> : <NotFoundPage />;
  return (
    <OrgArea
      key={workspace.data.workspaceId}
      orgId={workspace.data.orgId}
      workspaceId={workspace.data.workspaceId}
    />
  );
}
function OrgArea({ orgId, workspaceId }: { orgId: string; workspaceId: string }) {
  usePendingSendsGuard();
  useConversationKeys(workspaceId);
  const location = useLocation();
  const shellRef = useRef<HTMLDivElement>(null);
  useRouteFocus(shellRef, location.pathname);
  const api = useApiClient();
  const me = useQuery(meQuery(api)).data;
  const org = useQuery(orgQuery(api, orgId));
  const userId = me?.userId;
  useEffect(() => {
    // Remember only an organization that loaded: then the person is a member (Q4).
    if (org.isSuccess && userId !== undefined) rememberLastWorkspace({ userId, workspaceId });
  }, [org.isSuccess, userId, workspaceId]);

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
            <OrgSwitcher workspaceId={workspaceId} />
            {userId && <FindPeople workspaceId={workspaceId} meId={userId} />}
            {userId && (
              <ConversationList
                workspaceId={workspaceId}
                meId={userId}
                groupAction={<NewGroupButton workspaceId={workspaceId} meId={userId} />}
              />
            )}
            <OrgNav workspaceId={workspaceId} orgId={orgId} role={org.data.role} />
            <UserMenu workspaceId={workspaceId} org={org.data} />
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
