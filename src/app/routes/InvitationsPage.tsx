import { InviteButton } from '@/features/invitations';
import { useWorkspace } from '@/features/workspaces';
import { useTranslation } from 'react-i18next';
import { PaneHeader } from '@/shared/ui';
import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { orgQuery } from '@/features/organizations';
import { meQuery } from '@/features/profile';
import { InvitationList } from '@/features/invitations';
import { can } from '@/features/organizations';
import { useApiClient } from '@/shared/api';

export function InvitationsPage() {
  const { orgId = '', workspaceId = '' } = useWorkspace().data ?? {};
  const { t } = useTranslation();
  const api = useApiClient();
  const org = useQuery(orgQuery(api, orgId)).data; // loaded by WorkspaceLayout
  const me = useQuery(meQuery(api)).data; // loaded by SignedInGate
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <PaneHeader
        title={t('invitations.title')}
        back={{ to: `/w/${workspaceId}`, label: t('shell.back') }}
        headingRef={heading}
      >
        {org && me && (
          <InviteButton orgId={orgId} orgName={org.name} myRole={org.role} timeZone={me.timeZone} />
        )}
      </PaneHeader>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {org &&
          me &&
          (can(org.role, 'invitations.manage') ? (
            <InvitationList
              orgId={orgId}
              myRole={org.role}
              timeZone={me.timeZone}
              fallbackFocus={heading}
            />
          ) : (
            <p>{t('invitations.ownersAndAdmins')}</p>
          ))}
      </div>
    </>
  );
}
