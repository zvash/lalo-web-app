import { useOpenOrganization } from '@/features/workspaces';
import { useTranslation } from 'react-i18next';
import { CreateOrganizationForm } from '@/features/organizations';
export function CreateOrganizationPage() {
  const { t } = useTranslation();
  const open = useOpenOrganization();
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">{t('orgCreate.title')}</h1>
      <CreateOrganizationForm
        onCreated={(org) => {
          void open(org.id); // Back does not return to a sent form
        }}
      />
    </main>
  );
}
