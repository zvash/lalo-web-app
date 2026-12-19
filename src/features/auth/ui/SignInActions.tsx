import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthSession } from './session';
export function SignInActions({
  returnTo,
  register = false,
}: {
  returnTo: string;
  register?: boolean;
}) {
  const { t } = useTranslation();
  const session = useAuthSession();
  const [status, setStatus] = useState<'ready' | 'pending' | 'failed'>('ready');
  async function start(mode: 'signIn' | 'signUp') {
    setStatus('pending');
    try {
      await session[mode](returnTo);
      setStatus('ready');
    } catch {
      setStatus('failed');
    }
  }
  return (
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        disabled={status === 'pending'}
        onClick={() => {
          void start('signIn');
        }}
        className="rounded-lg bg-accent px-5 py-3 font-semibold text-on-accent hover:bg-accent-strong"
      >
        {t('home.signIn')}
      </button>
      {register && (
        <button
          type="button"
          disabled={status === 'pending'}
          onClick={() => {
            void start('signUp');
          }}
          className="rounded-lg border border-line bg-surface px-5 py-3 font-semibold hover:bg-surface-muted"
        >
          {t('home.createAccount')}
        </button>
      )}
      {status === 'failed' && (
        <p role="alert" className="text-danger">
          {t('auth.unavailable')}
        </p>
      )}
    </div>
  );
}
export function SignOutButton() {
  const auth = useAuthSession();
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="self-start rounded-lg bg-accent px-5 py-3 font-semibold text-on-accent hover:bg-accent-strong"
      onClick={() => {
        void auth.signOut();
      }}
    >
      {t('auth.signOut')}
    </button>
  );
}
