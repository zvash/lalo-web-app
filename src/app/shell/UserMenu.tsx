import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { meQuery } from '@/features/profile';
import { SignOutButton } from '@/features/auth';
import { useApiClient } from '@/shared/api';
import { Avatar } from '@/shared/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Organization, PersonName } from '@/shared/api';
import {
  OwnNamesDialog,
  initialSource,
  memberLabel,
  MemberName,
  usePerson,
} from '@/features/members';
export function UserMenu({
  org,
  workspaceId,
}: {
  workspaceId: string;
  readonly org: Organization;
}) {
  const { t } = useTranslation();
  const me = useQuery(meQuery(useApiClient())).data;
  const [namesOpen, setNamesOpen] = useState(false);
  const fallback: PersonName | undefined =
    me === undefined
      ? undefined
      : { userId: me.userId, username: org.username, nickname: org.nickname, status: 'ACTIVE' };
  const own = usePerson(workspaceId, me?.userId ?? '', fallback); // the people entry first (D3), then the detail
  if (me === undefined || own === undefined) return null;
  return (
    <div className="mt-auto flex items-center gap-3 border-t border-sidebar-line px-4 py-3">
      <Avatar id={me.userId} name={initialSource(memberLabel(own))} />
      <div className="min-w-0 flex-1">
        <span className="block truncate">
          <MemberName person={own} />
        </span>
        <button
          type="button"
          className="text-sm underline"
          onClick={() => {
            setNamesOpen(true);
          }}
        >
          {t('names.open')}
        </button>
        {' · '}
        <Link className="text-sm underline" to="/settings/profile">
          {t('shell.profile')}
        </Link>
      </div>
      <SignOutButton />
      <OwnNamesDialog
        workspaceId={workspaceId}
        orgName={org.name}
        current={own}
        open={namesOpen}
        onClose={() => {
          setNamesOpen(false);
        }}
      />
    </div>
  );
}
