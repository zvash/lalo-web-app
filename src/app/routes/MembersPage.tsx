import { InviteButton } from '@/features/invitations';
import { useWorkspace } from '@/features/workspaces';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { PaneHeader } from '@/shared/ui';
import { useRef, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { orgQuery } from '@/features/organizations';
import { meQuery } from '@/features/profile';
import { MemberList } from '@/features/members';
import { useApiClient } from '@/shared/api';
import { useOpenDirectMutation } from '@/features/conversations';

export function MembersPage() {
  const { orgId = '', workspaceId = '' } = useWorkspace().data ?? {};
  const { t } = useTranslation();

  const navigate = useNavigate();
  const openDirect = useOpenDirectMutation(workspaceId);
  const { mutate } = openDirect;
  const onMessage = useCallback(
    (userId: string) => {
      mutate(userId, { onSuccess: (c) => void navigate(`/w/${workspaceId}/c/${c.id}`) });
    },
    [mutate, navigate, workspaceId],
  );
  const api = useApiClient();
  const org = useQuery(orgQuery(api, orgId)).data; // loaded by WorkspaceLayout
  const me = useQuery(meQuery(api)).data; // loaded by SignedInGate
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <PaneHeader
        title={t('members.title')}
        back={{ to: `/w/${workspaceId}`, label: t('shell.back') }}
        headingRef={heading}
      >
        {org && me && (
          <InviteButton orgId={orgId} orgName={org.name} myRole={org.role} timeZone={me.timeZone} />
        )}
      </PaneHeader>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {org && me && (
          <MemberList
            onMessage={onMessage}
            messagePendingFor={openDirect.isPending ? openDirect.variables.input : null}
            workspaceId={workspaceId}
            orgName={org.name}
            viewer={{ userId: me.userId, role: org.role, timeZone: me.timeZone }}
            fallbackFocus={heading}
          />
        )}
      </div>
    </>
  );
}
