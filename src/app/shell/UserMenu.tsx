import { useQuery } from '@tanstack/react-query';
import { meQuery } from '@/features/profile';
import { SignOutButton } from '@/features/auth';
import { useApiClient } from '@/shared/api';
import { Avatar } from '@/shared/ui';
export function UserMenu() {
  const me = useQuery(meQuery(useApiClient())).data;
  if (me === undefined) return null;
  return (
    <div className="mt-auto flex items-center gap-3 border-t border-sidebar-line px-4 py-3">
      <Avatar id={me.userId} name={me.displayName} />
      <span dir="auto" className="min-w-0 flex-1 truncate">
        {me.displayName}
      </span>
      <SignOutButton />
    </div>
  );
}
