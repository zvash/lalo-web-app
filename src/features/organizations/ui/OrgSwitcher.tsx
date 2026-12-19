import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useApiClient } from '@/shared/api';
import { ChevronIcon } from '@/shared/ui';
import { orgQuery, orgsQuery } from '../api/queries';

export function OrgSwitcher({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  const api = useApiClient();
  const current = useQuery(orgQuery(api, orgId)).data;
  const [open, setOpen] = useState(false);
  const listId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // Escape closes and returns focus to the button (C14). A document listener: the open block has links.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="min-h-0 overflow-y-auto border-b border-sidebar-line p-3">
      <button
        ref={buttonRef}
        type="button"
        data-route-focus // the focus target on the phone list pane (C12)
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => {
          setOpen(!open);
        }}
        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-start hover:bg-sidebar-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
      >
        <span className="min-w-0">
          <span dir="auto" className="block truncate text-lg font-semibold">
            {current?.name}
          </span>{' '}
          <span className="block text-xs text-sidebar-ink-muted">{t('switcher.label')}</span>
        </span>
        <ChevronIcon open={open} />
      </button>
      {open && <SwitcherList id={listId} currentId={orgId} />}
    </div>
  );
}

function SwitcherList({ id, currentId }: { id: string; currentId: string }) {
  const { t } = useTranslation();
  const orgs = useInfiniteQuery(orgsQuery(useApiClient()));
  const items = orgs.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <div id={id} className="mt-2 flex flex-col gap-1">
      <ul>
        {items.map((org) => (
          <li key={org.id}>
            <Link
              to={`/o/${org.id}`}
              aria-current={org.id === currentId ? 'page' : undefined}
              className="block truncate rounded-md px-2 py-1.5 hover:bg-sidebar-hover aria-[current=page]:bg-sidebar-active aria-[current=page]:font-semibold"
            >
              <span dir="auto">{org.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      {orgs.hasNextPage && (
        <button
          type="button"
          disabled={orgs.isFetchingNextPage}
          onClick={() => {
            void orgs.fetchNextPage();
          }}
          className="rounded-md px-2 py-1.5 text-start hover:bg-sidebar-hover"
        >
          {t('orgs.showMore')}
        </button>
      )}
      <Link to="/orgs/new" className="rounded-md px-2 py-1.5 hover:bg-sidebar-hover">
        {t('orgs.create')}
      </Link>
      <Link to="/orgs" className="rounded-md px-2 py-1.5 hover:bg-sidebar-hover">
        {t('switcher.all')}
      </Link>
    </div>
  );
}
