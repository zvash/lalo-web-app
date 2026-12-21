import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useMatches } from 'react-router';
import { activePane } from './panes';

export function AppShell(props: {
  readonly sidebar: ReactNode;
  /** F5: the connection banner, full width above both panes (TRD 8.2, Q8). */
  readonly connectionStatus?: ReactNode;
  readonly children: ReactNode;
}) {
  const { t } = useTranslation();
  const pane = activePane(useMatches().map((match) => match.id));
  return (
    <div className="flex h-dvh flex-col bg-canvas text-ink">
      {props.connectionStatus}
      <div className="flex min-h-0 flex-1">
        {/* On the phone list pane the main pane is hidden, so the skip link has no target there. */}
        <a
          href="#main"
          className={`sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-10 focus:rounded focus:bg-surface focus:px-3 focus:py-2 ${pane === 'list' ? 'max-md:hidden' : ''}`}
        >
          {t('app.skipToMain')}
        </a>
        <nav
          aria-label={t('shell.navigation')}
          data-testid="sidebar"
          className={`${pane === 'list' ? 'flex' : 'hidden'} w-full shrink-0 flex-col bg-sidebar text-sidebar-ink md:flex md:w-72`}
        >
          {props.sidebar}
        </nav>
        <div className={`${pane === 'main' ? 'flex' : 'hidden'} min-w-0 flex-1 flex-col md:flex`}>
          <main id="main" data-testid="main" className="flex min-h-0 flex-1 flex-col">
            {props.children}
          </main>
        </div>
      </div>
    </div>
  );
}
