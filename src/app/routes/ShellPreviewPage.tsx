import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Composer } from '@/features/composer';
import { LanguageSelect } from '@/features/preferences';
import { Timeline, type TimelineMessageRow, type TimelineRow } from '@/features/timeline';
import { createDayFormatter, createTimeFormatter } from '@/shared/lib/datetime';
import { SAMPLE_CONVERSATIONS, SAMPLE_ME, sampleTimelineRows } from '@/mocks/sample-data';

/**
 * Design preview with sample data (/dev/preview). It proves that the layout, RTL/LTR,
 * the virtualized timeline and the Lexical composer work together, without a backend.
 * Only environments with `features.devPreview` (local, dev) have this route.
 *
 * Milestones F2–F4 build the real shell from the same components.
 */
const SAMPLE_SIZE = 2_000;

export function ShellPreviewPage() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const formatTime = useMemo(() => createTimeFormatter(locale, 'UTC'), [locale]);
  const formatDay = useMemo(() => createDayFormatter(locale, 'UTC'), [locale]);

  const [sent, setSent] = useState<TimelineMessageRow[]>([]);
  const rows = useMemo<TimelineRow[]>(
    () => [...sampleTimelineRows(SAMPLE_SIZE, formatDay), ...sent],
    [formatDay, sent],
  );

  const active = SAMPLE_CONVERSATIONS[0];
  const activeName = active?.name ?? '';

  const handleSend = useCallback((text: string) => {
    setSent((previous) => [
      ...previous,
      {
        kind: 'message',
        key: `local-${String(previous.length + 1)}`,
        senderId: SAMPLE_ME.id,
        senderName: SAMPLE_ME.name,
        text,
        createdAt: new Date().toISOString(),
        edited: false,
        deleted: false,
        isOwn: true,
        status: 'sent',
        continuesGroup: false,
      },
    ]);
  }, []);

  return (
    <div className="flex h-dvh bg-canvas text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-10 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
      >
        {t('app.skipToMain')}
      </a>

      <nav
        aria-label={t('shell.conversations')}
        className="hidden w-72 shrink-0 flex-col bg-sidebar text-sidebar-ink md:flex"
        data-testid="sidebar"
      >
        <div className="border-b border-sidebar-line px-4 py-3">
          <p className="text-lg font-semibold">Acme Design</p>
          <p className="text-xs text-sidebar-ink-muted">{t('preview.notice')}</p>
        </div>
        <ConversationSection
          title={t('shell.groups')}
          items={SAMPLE_CONVERSATIONS.filter((c) => c.kind === 'GROUP')}
          activeId={active?.id}
        />
        <ConversationSection
          title={t('shell.directMessages')}
          items={SAMPLE_CONVERSATIONS.filter((c) => c.kind === 'DIRECT')}
          activeId={active?.id}
        />
      </nav>

      <main id="main" className="flex min-w-0 flex-1 flex-col" data-testid="main">
        <header className="flex items-center justify-between gap-4 border-b border-line bg-surface px-4 py-3">
          <h1 className="truncate text-lg font-semibold">
            <bdi>{activeName}</bdi>
          </h1>
          <LanguageSelect />
        </header>
        <Timeline
          rows={rows}
          label={t('shell.messages', { name: activeName })}
          formatTime={formatTime}
          conversationKey={active?.id ?? 'none'}
        />
        <div className="border-t border-line bg-surface p-3">
          <Composer label={t('composer.label', { name: activeName })} onSend={handleSend} />
        </div>
      </main>
    </div>
  );
}

function ConversationSection({
  title,
  items,
  activeId,
}: {
  title: string;
  items: readonly { id: string; name: string; unreadCount: number }[];
  activeId: string | undefined;
}) {
  const { t } = useTranslation();
  return (
    <section className="px-2 py-3">
      <h2 className="px-2 pb-1 text-xs font-semibold tracking-wide text-sidebar-ink-muted uppercase">
        {title}
      </h2>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={item.id === activeId ? 'page' : undefined}
              className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-sidebar-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none aria-[current=page]:bg-sidebar-active aria-[current=page]:font-semibold"
            >
              <bdi className="truncate">{item.name}</bdi>
              {item.unreadCount > 0 && (
                <span className="rounded-full bg-accent-soft px-2 text-xs font-semibold text-on-accent-soft">
                  {item.unreadCount}
                  <span className="sr-only">{t('shell.unread', { count: item.unreadCount })}</span>
                </span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
