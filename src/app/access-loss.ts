import type { AccessLossReason } from '@/features/organizations';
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
import { drafts } from '@/shared/lib/drafts';
import type { NoticeInput } from '@/shared/lib/notifications';
import { whenUnobserved } from './when-unobserved';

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
export type ExitReason = AccessLossReason | 'LEFT';

export function createOrgExit(deps: AccessLossDeps) {
  const running = new Set<string>();
  async function exit(orgId: string, reason: ExitReason): Promise<void> {
    if (running.has(orgId)) return;
    running.add(orgId);
    try {
      const { queryClient } = deps;
      const name = knownOrgName(orgId, {
        detail: queryClient.getQueryData<Organization>(queryKeys.org(orgId)),
        memberships: queryClient.getQueryData<Me>(queryKeys.me())?.memberships,
        pages: queryClient.getQueryData<InfiniteData<CursorPage<MyOrganization>>>(queryKeys.orgs())
          ?.pages,
      });
      if (orgIdInPath(deps.currentPath()) === orgId) {
        await deps.navigate('/orgs');
        await whenUnobserved(queryClient, queryKeys.org(orgId));
      }
      await queryClient.cancelQueries({ queryKey: queryKeys.org(orgId) });
      queryClient.removeQueries({ queryKey: queryKeys.org(orgId) });
      deps.forgetLastOrg(orgId);
      drafts.forget(orgId); // F7
      void queryClient.invalidateQueries({ queryKey: queryKeys.me() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgs() });
      deps.notify(exitNotice(reason, name));
    } finally {
      running.delete(orgId);
    }
  }
  return {
    exit,
    /** The QueryCache and MutationCache onError (TRD 7.9), as in F2. */
    onApiError: async (error: unknown, key: readonly unknown[] | undefined) => {
      const loss = accessLossOf(isApiError(error) ? error : null, orgIdOfKey(key));
      if (loss !== null) await exit(loss.orgId, loss.reason);
    },
  };
}

function exitNotice(reason: ExitReason, name: string | null): NoticeInput {
  if (reason === 'LEFT')
    return name === null
      ? { kind: 'success', key: 'access.leftUnnamed' }
      : { kind: 'success', key: 'access.left', values: { org: name } };
  if (name === null) return { kind: 'error', key: `errors.${reason}` };
  return {
    kind: 'error',
    key: reason === 'NOT_A_MEMBER' ? 'access.lost' : 'access.gone',
    values: { org: name },
  };
}
