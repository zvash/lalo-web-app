import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router';
import { readLastOrg, startPath } from '@/features/organizations';
import { meQuery } from '@/features/profile';
import { useApiClient } from '@/shared/api';

/** "/" for a signed-in person (TRD 8.1, Q3). SignedInGate already loaded ['me'], so this reads the cache. */
export function RootRedirect() {
  const { data: me } = useQuery(meQuery(useApiClient()));
  if (me === undefined) return null;
  return <Navigate to={startPath(me.userId, me.memberships, readLastOrg())} replace />;
}
