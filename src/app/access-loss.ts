import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { accessLossOf, knownOrgName, orgIdInPath } from '@/features/organizations';
import {
  isApiError,
  orgIdOfKey,
  queryKeys,
  type CursorPage,
  type Me,
  type MyOrganization,
  type Organization,
} from '@/shared/api';
import type { NoticeInput } from '@/shared/lib/notifications';

export interface AccessLossDeps {
  readonly queryClient: QueryClient;
  /** For example `() => router.state.location.pathname`. */
  readonly currentPath: () => string;
  /** For example `(to) => router.navigate(to, { replace: true })`. */
  readonly navigate: (to: string) => Promise<void>;
  readonly notify: (notice: NoticeInput) => void;
  readonly forgetLastOrg: (orgId: string) => void;
}

/**
 * The one place that handles access loss (TRD 7.9, ID-11). The QueryCache and MutationCache call it for every
 * failed request with the request's key; F5 calls it for `membership.removed`. Order (C3):
 * 1. read the name while the cache still has it;
 * 2. leave the organization's pages (replace, so Back does not return there) — a mounted screen that observes
 *    a removed query fetches it again at once, which would loop on 403;
 * 3. cancel and remove every ['org', orgId, …] entry; 4. forget the remembered organization;
 * 5. refresh ['me'] and ['orgs']; 6. show the notice.
 */
export function createAccessLossHandler(deps: AccessLossDeps) {
  const running = new Set<string>(); // ten failed requests of one organization → one cleanup
  return async (error: unknown, key: readonly unknown[] | undefined): Promise<void> => {
    const loss = accessLossOf(isApiError(error) ? error : null, orgIdOfKey(key));
    if (loss === null || running.has(loss.orgId)) return;
    running.add(loss.orgId);
    try {
      const { queryClient } = deps;
      const name = knownOrgName(loss.orgId, {
        detail: queryClient.getQueryData<Organization>(queryKeys.org(loss.orgId)),
        memberships: queryClient.getQueryData<Me>(queryKeys.me())?.memberships,
        pages: queryClient.getQueryData<InfiniteData<CursorPage<MyOrganization>>>(queryKeys.orgs())
          ?.pages,
      });
      if (orgIdInPath(deps.currentPath()) === loss.orgId) await deps.navigate('/orgs');
      await queryClient.cancelQueries({ queryKey: queryKeys.org(loss.orgId) });
      queryClient.removeQueries({ queryKey: queryKeys.org(loss.orgId) });
      deps.forgetLastOrg(loss.orgId);
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgs() });
      deps.notify(
        name === null
          ? { kind: 'error', key: `errors.${loss.reason}` }
          : {
              kind: 'error',
              key: loss.reason === 'NOT_A_MEMBER' ? 'access.lost' : 'access.gone',
              values: { org: name },
            },
      );
    } finally {
      running.delete(loss.orgId);
    }
  };
}
