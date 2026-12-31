import type { MyWorkspace } from '@/shared/api';

export function workspaceFixture(workspaceId: string, orgId: string): MyWorkspace {
  return {
    workspaceId,
    orgId,
    name: 'Acme',
    organizationName: 'Acme',
    slug: 'acme',
    role: 'MEMBER',
    organizationRole: 'MEMBER',
    username: 'member',
    fullName: 'Member',
    displayName: null,
  };
}
