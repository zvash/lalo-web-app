import { can } from '@/features/organizations';
import type { OrgRole } from '@/shared/api';
import { NavLink } from 'react-router';
import { useTranslation } from 'react-i18next';
export function OrgNav({ orgId, role }: { readonly orgId: string; role: OrgRole }) {
  const { t } = useTranslation();
  const links = [
    { to: `/o/${orgId}/search`, label: t('shell.search') },
    { to: `/o/${orgId}/members`, label: t('shell.members') },
    ...(can(role, 'invitations.manage')
      ? [{ to: `/o/${orgId}/invitations`, label: t('shell.invitations') }]
      : []),
    { to: `/o/${orgId}/settings`, label: t('shell.settings') },
  ];
  return (
    <ul className="flex flex-col gap-1 p-2">
      {links.map((link) => (
        <li key={link.to}>
          <NavLink
            to={link.to}
            className="block rounded-md px-2 py-1.5 hover:bg-sidebar-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none aria-[current=page]:bg-sidebar-active aria-[current=page]:font-semibold"
          >
            {link.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
