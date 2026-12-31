import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { meQuery } from '@/features/profile';
import { MessageSearch } from '@/features/search';
import { useApiClient } from '@/shared/api';
import { PaneHeader } from '@/shared/ui';

export function SearchPage() {
  const { workspaceId = '' } = useParams();
  const { t } = useTranslation();
  const me = useQuery(meQuery(useApiClient())).data; // loaded by SignedInGate
  return (
    <>
      <PaneHeader
        title={t('search.title')}
        back={{ to: `/w/${workspaceId}`, label: t('shell.back') }}
      />
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {me && <MessageSearch workspaceId={workspaceId} meId={me.userId} timeZone={me.timeZone} />}
      </div>
    </>
  );
}
