import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { PaneHeader } from '@/shared/ui';
export function OrgSettingsStub() {
  const { t } = useTranslation();
  const { orgId = '' } = useParams();
  return (
    <PaneHeader
      title={t('orgSettings.title')}
      back={{ to: '/o/' + orgId, label: t('shell.back') }}
    />
  );
}
