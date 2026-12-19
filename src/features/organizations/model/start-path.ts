import type { LastOrg } from './last-org';

/**
 * Where "/" goes for a signed-in person (TRD 8.1, Q3):
 * 1. the remembered organization, if it is this person's and still one of their memberships;
 * 2. else the first membership (the server orders memberships like GET /v1/orgs);
 * 3. else the organization picker, which offers "Create organization".
 */
export function startPath(
  userId: string,
  memberships: readonly { readonly orgId?: string }[],
  last: LastOrg | null,
): string {
  const ids = memberships.flatMap((m) => (m.orgId === undefined ? [] : [m.orgId]));
  if (last?.userId === userId && ids.includes(last.orgId)) return `/o/${last.orgId}`;
  const first = ids[0];
  return first === undefined ? '/orgs' : `/o/${first}`;
}
