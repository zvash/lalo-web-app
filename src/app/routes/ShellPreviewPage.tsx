import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/shared/ui';
import { Composer } from '@/features/composer';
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
  const { t } = useTranslation();
  const formatTime = useMemo(() => createTimeFormatter('UTC'), []);
  const formatDay = useMemo(() => createDayFormatter('UTC'), []);

  const [open, setOpen] = useState(false);
  // src/app/routes/ShellPreviewPage.tsx — the sample names go where real names go (TRD 8.11)
  const PREVIEW_ORG = 'preview';
  const queryClient = useQueryClient();
  useState(() => {
    writePeople(queryClient, PREVIEW_ORG, SAMPLE_PEOPLE); // a lazy initializer runs once, before the first render
    return null;
  });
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
        messageId: null,
        seq: null,
        system: false,
        errorCode: null,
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
          <button
            type="button"
            className="shrink-0 rounded border border-line p-2 text-sm"
            onClick={() => {
              setOpen(true);
            }}
          >
            {t('preview.dialogOpen')}
          </button>
          <Dialog
            open={open}
            onClose={() => {
              setOpen(false);
            }}
            title={t('preview.dialogTitle')}
          >
            <label>
              {t('preview.sample')}
              <input className="block rounded border border-line p-2" dir="auto" />
            </label>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                }}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="rounded bg-accent px-3 py-2 text-on-accent"
                onClick={() => {
                  setOpen(false);
                }}
              >
                {t('preview.done')}
              </button>
            </div>
          </Dialog>
        </header>
        <Timeline
          orgId={PREVIEW_ORG}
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

import { useQueryClient } from '@tanstack/react-query';
import { writePeople } from '@/shared/api';
import { SAMPLE_PEOPLE } from '@/mocks/sample-data';
