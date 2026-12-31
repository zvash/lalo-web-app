import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import { readLastWorkspace, startPath, workspacesQuery } from '@/features/workspaces';
import { meQuery } from '@/features/profile';
import { useApiClient } from '@/shared/api';

/** "/" for a signed-in person (TRD 8.1, Q3). Resolve the remembered workspace against current memberships. */
export function RootRedirect() {
  const { data: me } = useQuery(meQuery(useApiClient()));
  const list = useQuery(workspacesQuery(useApiClient()));
  if (list.isError) throw list.error;
  if (!list.data) return null;
  if (me === undefined) return null;
  return <Navigate to={startPath(me.userId, list.data, readLastWorkspace())} replace />;
}
