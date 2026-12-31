import { QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { mutationKeys, queryKeys } from '@/shared/api';
import type { ConversationListState } from '@/features/conversations';
import { reportVisibleRange, type TimelineWindow } from '@/features/timeline';
import { CONVERSATION, ORG } from '../model/frames.test-data';
import { createReconciler } from './reconcile';
import { fakeBackend, meWith, msg } from './fake-backend.test-data';

const ready = (...workspaceIds: string[]) => ({ heartbeatIntervalMs: 25_000, workspaceIds });
const OTHER = '0193a2c4-0000-7000-8000-0000000000ff';

function setup(serverSeqs: number) {
  const backend = fakeBackend(Array.from({ length: serverSeqs }, (_, i) => msg(i + 1)));
  const leaveWorkspace = vi.fn();
  const reconcile = createReconciler({
    api: backend.api,
    client: backend.client,
    leaveWorkspace,
  });
  return {
    ...backend,
    leaveWorkspace,
    reconcile: (r = ready(ORG)) => reconcile(r, new AbortController().signal),
  };
}

describe('reconciliation on session.ready (TRD 7.8.5)', () => {
  it('CHT-09: page 1 of the list again, the gap from the last message, then the rendered range', async () => {
    const s = setup(40);
    await s.show();
    reportVisibleRange(CONVERSATION, { first: 21, last: 40 });
    s.messages.push(msg(41), msg(42));
    s.messages[29] = msg(30, {
      version: 2,
      text: 'edited while away',
      editedAt: '2026-12-08T10:00:00Z',
    });
    await s.reconcile();
    const bounds = s
      .historyRequests()
      .map((u) => ['limit', 'afterSeq', 'beforeSeq'].map((name) => u.searchParams.get(name)));
    expect(bounds).toEqual([
      ['50', '40', '9007199254740991'], // the gap from the last message (TRD 7.8.5 step 4)
      ['100', '20', '41'], // the rendered range 21–40 (Q4)
    ]);
    expect(s.requests.some((u) => u.pathname === `/v1/workspaces/${ORG}/conversations`)).toBe(true);
    const window = s.client.getQueryData<TimelineWindow>(queryKeys.timeline(ORG, CONVERSATION));
    expect(window?.messages.at(-1)?.seq).toBe(42);
    expect(window?.messages.find((m) => m.seq === 30)?.text).toBe('edited while away');
    expect(s.leaveWorkspace).not.toHaveBeenCalled();
    reportVisibleRange(CONVERSATION, null);
  });

  it('TRD 7.8.5 step 2: the same organizations need no profile request', async () => {
    const s = setup(1);
    await s.reconcile(ready(ORG));
    expect(s.requests.some((u) => u.pathname === '/v1/me/workspaces')).toBe(false);
  });

  it('Q5: an organization missing from session.ready is left only when GET /v1/me/workspaces agrees', async () => {
    const s = setup(1);
    s.client.setQueryData(queryKeys.workspaces(), meWith(ORG, OTHER));
    s.watchMe(); // SignedInGate observes ['me'] in the app
    s.setMe(meWith(ORG, OTHER)); // REST still lists it: a race, not a removal
    await s.reconcile(ready(ORG));
    expect(s.leaveWorkspace).not.toHaveBeenCalled();
    s.setMe(meWith(ORG));
    await s.reconcile(ready(ORG));
    expect(s.leaveWorkspace).toHaveBeenCalledWith(OTHER, null, meWith(OTHER)[0]);
  });

  it('GRP-08: a missed removal reaches the history access-loss hook and inactive lists still expire', async () => {
    const s = setup(40);
    await s.show();
    const other = queryKeys.conversations(OTHER);
    s.client.setQueryData(other, { items: [] });
    const failed: unknown[] = [];
    const unsubscribe = s.client.getMutationCache().subscribe(({ mutation }) => {
      if (mutation?.state.status === 'error') failed.push(mutation.options.mutationKey);
    });
    const normal = s.fetch.getMockImplementation();
    if (!normal) throw new Error('fixture');
    s.fetch.mockImplementation((req) =>
      new URL(req.url).pathname.endsWith('/messages')
        ? Promise.resolve(
            Response.json(
              { status: 404, code: 'CONVERSATION_NOT_FOUND', title: 'Missing' },
              { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
            ),
          )
        : normal(req),
    );
    await expect(s.reconcile()).rejects.toMatchObject({ code: 'CONVERSATION_NOT_FOUND' });
    expect(failed).toContainEqual(mutationKeys.history(ORG, CONVERSATION));
    expect(s.client.getQueryState(other)?.isInvalidated).toBe(true);
    unsubscribe();
  });

  it('TRD 7.8.5 step 5: data that no screen shows becomes stale without a request', async () => {
    const s = setup(1);
    const other = queryKeys.conversations(OTHER);
    s.client.setQueryData(other, { items: [], nextCursor: null, pages: 1, loadedAt: 0 });
    await s.reconcile();
    expect(s.client.getQueryState(other)?.isInvalidated).toBe(true);
    expect(s.requests.some((u) => u.pathname.includes(OTHER))).toBe(false);
  });
  it('SRC-07: a departure lost with the socket leaves no hits: hidden searches go, a visible one asks again', async () => {
    const s = setup(1);
    const hidden = queryKeys.messageSearch(ORG, { q: 'hidden' });
    const visible = queryKeys.messageSearch(ORG, { q: 'visible' });
    s.client.setQueryData(hidden, { pages: [], pageParams: [] });
    s.client.setQueryData(visible, 'hits from before');
    const search = vi.fn(() => Promise.resolve('hits from now'));
    const stop = new QueryObserver(s.client, {
      queryKey: visible,
      queryFn: search,
      staleTime: 30_000,
    }).subscribe(() => undefined);
    expect(search).not.toHaveBeenCalled();
    await s.reconcile();
    expect(s.client.getQueryState(hidden)).toBeUndefined();
    await vi.waitFor(() => {
      expect(s.client.getQueryData(visible)).toBe('hits from now');
    });
    expect(search).toHaveBeenCalledTimes(1);
    stop();
  });

  it('FQA-08: initial history starts before socket and snapshot misses a message', async () => {
    const s = setup(40);
    const normal = s.fetch.getMockImplementation();
    if (!normal) throw new Error('fixture');
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    s.fetch.mockImplementation(async (req) => {
      const snapshot = await normal(req);
      await gate;
      return snapshot;
    });
    const showing = s.show();
    await vi.waitFor(() => {
      expect(s.historyRequests()).toHaveLength(1);
    });
    s.messages.push(msg(41));
    const recovery = s.reconcile();
    release();
    await Promise.all([showing, recovery]);
    expect(
      s.client.getQueryData<ConversationListState>(queryKeys.conversations(ORG))?.items[0]?.lastSeq,
    ).toBe(41);
    expect(
      s.client.getQueryData<TimelineWindow>(queryKeys.timeline(ORG, CONVERSATION))?.messages.at(-1)
        ?.seq,
    ).toBe(41);
  });

  it.each(['/v1/me/workspaces', `/v1/workspaces/${ORG}/conversations`])(
    'Q22: reports a failed %s refresh after independent repairs',
    async (path) => {
      const s = setup(40);
      s.watchMe();
      await s.show();
      const other = queryKeys.conversations(OTHER);
      s.client.setQueryData(other, { items: [] });
      const normal = s.fetch.getMockImplementation();
      if (!normal) throw new Error('fixture');
      s.fetch.mockImplementation((req) =>
        new URL(req.url).pathname === path
          ? Promise.resolve(new Response(null, { status: 500 }))
          : normal(req),
      );
      await expect(s.reconcile(ready())).rejects.toBeDefined();
      expect(s.historyRequests()).toHaveLength(1);
      expect(s.client.getQueryState(other)?.isInvalidated).toBe(true);
      expect(s.leaveWorkspace).not.toHaveBeenCalled();
    },
  );
});
