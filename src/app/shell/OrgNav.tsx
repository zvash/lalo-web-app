import { NavLink } from 'react-router';
import { useTranslation } from 'react-i18next';
export function OrgNav({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-1 p-2">
      <li>
        <NavLink
          to={`/o/${orgId}/settings`}
          className="block rounded-md px-2 py-1.5 hover:bg-sidebar-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none aria-[current=page]:bg-sidebar-active aria-[current=page]:font-semibold"
        >
          {t('shell.settings')}
        </NavLink>
      </li>
    </ul>
  );
}
