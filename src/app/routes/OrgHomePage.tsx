import { PaneHeader } from '@/shared/ui';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { orgQuery } from '@/features/organizations';
import { useApiClient } from '@/shared/api';
export function OrgHomePage() {
  const { orgId = '' } = useParams();
  const { t } = useTranslation();
  const org = useQuery(orgQuery(useApiClient(), orgId)).data;
  return (
    <>
      <PaneHeader title={<span dir="auto">{org?.name}</span>} />
      <p className="p-4 text-ink-muted">{t('orgHome.empty')}</p>
    </>
  );
}
