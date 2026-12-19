import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/shared/api';
import { useRuntimeConfig } from '@/shared/config';
import { useAuthSession } from './session';
import { SignOutButton } from './SignInActions';
export function EmailNotVerifiedScreen() {
  const { t } = useTranslation();
  const auth = useAuthSession();
  const config = useRuntimeConfig();
  const queryClient = useQueryClient();
  const retry = useMutation({
    mutationFn: async () => {
      await auth.refreshNow();
      await queryClient.resetQueries({ queryKey: queryKeys.me() });
    },
  });
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold text-ink">{t('auth.emailNotVerified.title')}</h1>
      <p className="text-ink-muted">{t('auth.emailNotVerified.body')}</p>
      <a
        href={`${config.oidc.authority}/account`}
        target="_blank"
        rel="noopener noreferrer"
        className="self-start text-accent underline"
      >
        {t('auth.emailNotVerified.account')}
      </a>
      <div className="flex gap-3">
        <button
          type="button"
          disabled={retry.isPending}
          onClick={() => {
            retry.mutate();
          }}
          className="rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
        >
          {t('auth.emailNotVerified.retry')}
        </button>
        <SignOutButton />
      </div>
      {retry.isError && <p role="alert">{t('error.body')}</p>}
    </main>
  );
}
