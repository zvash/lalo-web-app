import { workspacesQuery } from '@/features/workspaces';
import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useApiClient } from '@/shared/api';
import { InlineError } from '@/shared/ui';
import { orgsQuery } from '../api/queries';

export function OrgList() {
  const { t } = useTranslation();
  const list = useQuery(workspacesQuery(useApiClient()));
  const orgs = useInfiniteQuery(orgsQuery(useApiClient()));
  if (list.isError) throw list.error;
  if (orgs.isPending || list.isPending) return <p aria-busy="true">{t('orgs.loading')}</p>;
  if (orgs.isError) {
    return (
      <InlineError
        error={orgs.error}
        onRetry={() => {
          void orgs.refetch();
        }}
      />
    );
  }
  const items = orgs.data.pages.flatMap((page) =>
    page.items.flatMap((org) => list.data.filter((row) => row.orgId === org.id)),
  );
  if (items.length === 0) {
    return (
      <section
        aria-labelledby="orgs-empty"
        className="rounded-lg border border-line bg-surface p-4"
      >
        <h2 id="orgs-empty" className="font-semibold">
          {t('orgs.emptyTitle')}
        </h2>
        <p className="text-ink-muted">{t('orgs.emptyBody')}</p>
      </section>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
        {items.map((org) => (
          <li key={org.workspaceId}>
            <Link
              to={`/w/${org.workspaceId}`}
              className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none"
            >
              <span className="min-w-0">
                <span dir="auto" className="block truncate font-semibold">
                  {org.name}
                </span>
                <span dir="ltr" className="block text-sm text-ink-muted">
                  {org.slug}
                </span>
              </span>
              <span className="shrink-0 text-sm text-ink-muted">{t(`roles.${org.role}`)}</span>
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
          className="self-start rounded-lg border border-line bg-surface px-4 py-2 hover:bg-surface-muted"
        >
          {orgs.isFetchingNextPage ? t('orgs.loadingMore') : t('orgs.showMore')}
        </button>
      )}
    </div>
  );
}
