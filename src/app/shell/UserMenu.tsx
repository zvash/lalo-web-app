import { useQuery } from '@tanstack/react-query';
import { meQuery } from '@/features/profile';
import { SignOutButton } from '@/features/auth';
import { useApiClient } from '@/shared/api';
import { Avatar } from '@/shared/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
export function UserMenu() {
  const { t } = useTranslation();
  const me = useQuery(meQuery(useApiClient())).data;
  if (me === undefined) return null;
  return (
    <div className="mt-auto flex items-center gap-3 border-t border-sidebar-line px-4 py-3">
      <Avatar id={me.userId} name={me.displayName} />
      <div className="min-w-0 flex-1">
        <span dir="auto" className="block truncate">
          {me.displayName}
        </span>
        <Link className="text-sm underline" to="/settings/profile">
          {t('shell.profile')}
        </Link>
      </div>
      <SignOutButton />
    </div>
  );
}
