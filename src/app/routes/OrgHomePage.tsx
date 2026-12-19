import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { orgQuery } from '@/features/organizations';
import { useApiClient } from '@/shared/api';
export function OrgHomePage() {
  const { orgId = '' } = useParams();
  const { t } = useTranslation();
  const org = useQuery(orgQuery(useApiClient(), orgId)).data; // cached by OrgLayout: no second request
  return (
    <main id="main" className="flex flex-1 flex-col gap-2 p-4">
      <h1 dir="auto" className="text-2xl font-semibold">
        {org?.name}
      </h1>
      <p className="text-ink-muted">{t('orgHome.empty')}</p>
    </main>
  );
}
