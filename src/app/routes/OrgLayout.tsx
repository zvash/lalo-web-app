import { SignOutButton } from '@/features/auth';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Outlet, useParams } from 'react-router';
import { accessLossOf, orgQuery, rememberLastOrg } from '@/features/organizations';
import { meQuery } from '@/features/profile';
import { isApiError, useApiClient } from '@/shared/api';
import { isUuid } from '@/shared/lib/ids';
import { InlineError } from '@/shared/ui';
import { LoadingScreen } from './LoadingScreen';
import { NotFoundPage } from './NotFoundPage';

export function OrgLayout() {
  const { orgId = '' } = useParams();
  if (!isUuid(orgId)) return <NotFoundPage />; // no request for /o/not-an-id
  // key: another organization starts with fresh UI state (open switcher, form input) (C8)
  return <OrgArea key={orgId} orgId={orgId} />;
}

function OrgArea({ orgId }: { orgId: string }) {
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
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 border-b border-line p-4">
        <span dir="auto">{me?.displayName}</span>
        <SignOutButton />
      </header>
      <Outlet />
    </div>
  );
}
