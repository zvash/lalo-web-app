import { useOrgExit } from '../org-exit';
import { LeaveOrganizationSection } from '@/features/members';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { PaneHeader } from '@/shared/ui';
import { orgQuery, OrgSettingsForm } from '@/features/organizations';
import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@/shared/api';
export function OrgSettingsPage() {
  const { orgId = '' } = useParams();
  const exit = useOrgExit();
  const { t } = useTranslation();
  const org = useQuery(orgQuery(useApiClient(), orgId)).data; // loaded by OrgLayout
  return (
    <>
      <PaneHeader
        title={t('orgSettings.title')}
        back={{ to: `/o/${orgId}`, label: t('shell.back') }}
      />
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="max-w-xl">
          {org && <OrgSettingsForm key={org.id} org={org} />}
          {org && (
            <LeaveOrganizationSection
              workspaceId={org.id}
              orgName={org.name}
              onLeft={() => {
                void exit(org.id, 'LEFT');
              }}
            />
          )}
        </div>
      </div>
    </>
  );
}
