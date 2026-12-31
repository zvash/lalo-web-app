import { queryOptions, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { queryKeys, unwrap, useApiClient, type ApiClient } from '@/shared/api';

const listWorkspaces = (api: ApiClient, signal: AbortSignal) =>
  unwrap(api.GET('/v1/me/workspaces', { signal }));
export function workspacesQuery(api: ApiClient) {
  return queryOptions({
    queryKey: queryKeys.workspaces(),
    queryFn: ({ signal }) => listWorkspaces(api, signal),
    staleTime: 60000,
  });
}
export function cachedWorkspaces(client: QueryClient) {
  return (
    client.getQueryData<Awaited<ReturnType<typeof listWorkspaces>>>(queryKeys.workspaces()) ?? []
  );
}
export function useWorkspace() {
  const { workspaceId, orgId } = useParams();
  return useQuery({
    ...workspacesQuery(useApiClient()),
    select: (rows) =>
      rows.find((row) =>
        workspaceId !== undefined ? row.workspaceId === workspaceId : row.orgId === orgId,
      ),
  });
}
export function useOpenOrganization() {
  const api = useApiClient();
  const client = useQueryClient();
  const navigate = useNavigate();
  return async (orgId: string) => {
    const rows = await client.query({ ...workspacesQuery(api), staleTime: 0 }).catch(() => []);
    const workspace = rows.find((row) => row.orgId === orgId);
    await navigate(workspace ? '/w/' + workspace.workspaceId : '/workspaces', { replace: true });
  };
}

export function organizationKeyForWorkspace(client: QueryClient, workspaceId: string) {
  const row = cachedWorkspaces(client).find((item) => item.workspaceId === workspaceId);
  return row ? queryKeys.org(row.orgId) : undefined;
}
