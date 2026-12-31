import type { Query, QueryClient } from '@tanstack/react-query';
import {
  type ApiClient,
  type Message,
  type MessageChange,
  queryKeys,
  mutationKeys,
  isApiError,
  ErrorCodes,
  NO_PEOPLE,
  type People,
} from '@/shared/api';
import type { Seq } from '@/shared/lib/seq';
import { personIdsOf } from '../model/system-message';
import { fillGap, type GapFill } from '../model/gap-fill';
import {
  type Gap,
  type TimelineWindow,
  applyGapFill,
  applyMessageCreated,
  applyMessagePatch,
  findMessage,
  refreshRange,
} from '../model/timeline-window';
import { visibleRangeOf } from '../model/visible-range';
import { fetchHistory, type Bounds } from './history-api';
import { timelineQuery } from './queries';

/** "No upper bound" for a gap fill to the live end (the API takes up to 2^63 − 1). */
const NO_BOUND = Number.MAX_SAFE_INTEGER;
const RANGE_LIMIT = 100; // one request covers the < 80 rendered rows (TRD 8.6)

const entry = (client: QueryClient, workspaceId: string, conversationId: string) =>
  client.getQueryCache().find<TimelineWindow>({
    queryKey: queryKeys.timeline(workspaceId, conversationId),
    exact: true,
  });
/** A timeline is on screen when a component observes it (the LRU uses the same rule, F4 Step 7.2). */
const onScreen = (query: Query<TimelineWindow> | undefined) =>
  (query?.getObserversCount() ?? 0) > 0;

/**
 * An event that arrives while the FIRST page of a timeline loads must wait for it: there is no window to change yet,
 * and the page (read before the event) would not contain it. client.query() joins the running request.
 */
async function afterFirstLoad(
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
) {
  const query = entry(client, workspaceId, conversationId);
  if (
    query !== undefined &&
    query.state.data === undefined &&
    query.state.fetchStatus === 'fetching'
  )
    await client.query(timelineQuery(api, workspaceId, conversationId)).catch(() => undefined);
}

// Use the existing history mutation key so the global access-loss hooks see failed
// reads even when they originate outside React (a live gap or a reconnect).
function readLiveHistory(
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  bounds: Bounds,
  signal?: AbortSignal,
) {
  return client
    .getMutationCache()
    .build(client, {
      mutationKey: mutationKeys.history(workspaceId, conversationId),
      mutationFn: ({ workspaceId }: { workspaceId: string }) =>
        fetchHistory(api, client, workspaceId, conversationId, bounds, signal),
      retry: false,
      gcTime: 0,
      networkMode: 'always',
    })
    .execute({ workspaceId });
}

/**
 * Fill (afterSeq, beforeSeq) and insert the result, plus `message` when one revealed the gap (TRD 7.6, F4 Q4, Q5).
 * A failed or too long fill keeps the reader's place and offers "Jump to latest". Shared with the send pipeline.
 */
export async function fillThenInsert(
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  gap: Gap,
  message: Message | null,
  signal?: AbortSignal,
): Promise<void> {
  let fill: GapFill;
  try {
    fill = await fillGap(
      (afterSeq, beforeSeq) =>
        readLiveHistory(api, client, workspaceId, conversationId, { afterSeq, beforeSeq }, signal),
      gap.afterSeq,
      gap.beforeSeq,
    );
  } catch (error) {
    if (signal?.aborted) return;
    if (
      isApiError(error) &&
      (error.is(ErrorCodes.CONVERSATION_NOT_FOUND) ||
        error.is(ErrorCodes.NOT_A_MEMBER) ||
        error.is(ErrorCodes.ORGANIZATION_NOT_FOUND))
    ) {
      if (signal) throw error; // stop the range refresh after an access exit
      return; // the cache hook handled the exit, a confirmed send still succeeded
    }
    fill = { kind: 'tooLarge', afterSeq: gap.afterSeq };
  }
  // Read after the last await (E1): the updater gets the window as it is now.
  client.setQueryData<TimelineWindow>(queryKeys.timeline(workspaceId, conversationId), (w) =>
    w === undefined ? w : applyGapFill(w, fill, message),
  );
}

/** F5 message.created (TRD 7.6): append, fill a gap first, or only raise highestSeq while away from the live end. */
export async function applyLiveMessage(
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  message: Message,
  previousSeq: number,
): Promise<void> {
  await afterFirstLoad(api, client, workspaceId, conversationId);
  const key = queryKeys.timeline(workspaceId, conversationId);
  const current = client.getQueryData<TimelineWindow>(key);
  if (current === undefined) return; // not cached: the next open loads it
  const { window, gap } = applyMessageCreated(current, message, previousSeq);
  client.setQueryData<TimelineWindow>(key, (latest) => (latest === current ? window : latest));
  // A cached window that nobody looks at catches up when it opens again (F4 Q3): no requests for it now.
  if (gap !== null && onScreen(entry(client, workspaceId, conversationId)))
    await fillThenInsert(api, client, workspaceId, conversationId, gap, message);
}

/**
 * F5 message.updated / message.deleted (TRD 7.6): a higher version replaces the row. Q2: a change for a message that
 * this window does not have yet, above its end, is a gap signal: load up to and including that message over REST.
 */
export async function applyLivePatch(
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  change: MessageChange,
): Promise<void> {
  await afterFirstLoad(api, client, workspaceId, conversationId);
  const key = queryKeys.timeline(workspaceId, conversationId);
  const current = client.getQueryData<TimelineWindow>(key);
  if (current === undefined) return;
  if (findMessage(current, change.id) !== undefined) {
    client.setQueryData<TimelineWindow>(key, (w) =>
      w === undefined ? w : applyMessagePatch(w, change),
    );
    return;
  }
  const first = current.messages[0]?.seq;
  const last = current.messages.at(-1)?.seq ?? 0;
  if (current.hasNewer || (first !== undefined && change.seq < first)) return; // not this window's part
  if (!onScreen(entry(client, workspaceId, conversationId))) return;
  const gap = { afterSeq: Math.min(last, change.seq - 1), beforeSeq: change.seq + 1 };
  await fillThenInsert(api, client, workspaceId, conversationId, gap, null);
}

/**
 * TRD 7.8.5 step 4 for a timeline on screen: at the live end, fill from the last message (at most 5 pages; a longer gap
 * keeps the reader's place, Q3); then refresh the rendered rows, because edits and deletes keep their seq (Q4).
 */
export async function reconcileTimeline(
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  signal?: AbortSignal,
): Promise<void> {
  // The first page may have been read before the socket connected.
  await afterFirstLoad(api, client, workspaceId, conversationId);
  if (signal?.aborted || !onScreen(entry(client, workspaceId, conversationId))) return;
  const before = client.getQueryData<TimelineWindow>(
    queryKeys.timeline(workspaceId, conversationId),
  );
  if (before === undefined) return;
  if (!before.hasNewer) {
    const last = before.messages.at(-1)?.seq ?? 0;
    await fillThenInsert(
      api,
      client,
      workspaceId,
      conversationId,
      { afterSeq: last, beforeSeq: NO_BOUND },
      null,
      signal,
    );
  }
  const range = visibleRangeOf(conversationId);
  if (range === null || signal?.aborted) return;
  const page = await readLiveHistory(
    api,
    client,
    workspaceId,
    conversationId,
    { afterSeq: range.first - 1, beforeSeq: range.last + 1, limit: RANGE_LIMIT },
    signal,
  );
  client.setQueryData<TimelineWindow>(queryKeys.timeline(workspaceId, conversationId), (w) =>
    w === undefined ? w : refreshRange(w, page.items),
  );
}

/**
 * F6: after my own group change (add, remove, rename) the answer names the new last `seq` (or REST does). Bring a
 * timeline on screen at the live end up to it now, so "You added احمد." shows even when the push is late or lost.
 * The push of the same SYSTEM message is deduplicated by id (FQA-08).
 */
export async function catchUpTimeline(
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  seq: Seq,
): Promise<void> {
  await afterFirstLoad(api, client, workspaceId, conversationId);
  const current = client.getQueryData<TimelineWindow>(
    queryKeys.timeline(workspaceId, conversationId),
  );
  if (current === undefined || current.hasNewer) return; // away from the live end: "Jump to latest" covers it
  const last = current.messages.at(-1)?.seq ?? 0;
  if (last >= seq || !onScreen(entry(client, workspaceId, conversationId))) return;
  await fillThenInsert(
    api,
    client,
    workspaceId,
    conversationId,
    { afterSeq: last, beforeSeq: seq + 1 },
    null,
  );
}

/**
 * F6 (Q3): a pushed message carries IDs, not names (AsyncAPI: "Get names over REST"). When a timeline on screen shows
 * a person the people entry does not know yet — a new member's first message, the people of a SYSTEM message — read
 * that one message over REST: every history page carries the names of the people it mentions (backend TRD 9.2).
 * Until then the row says "someone". A failure leaves it so; the next history read brings the names.
 */
export async function repairNames(
  api: ApiClient,
  client: QueryClient,
  workspaceId: string,
  conversationId: string,
  message: Message,
): Promise<void> {
  if (!onScreen(entry(client, workspaceId, conversationId))) return;
  const people = client.getQueryData<People>(queryKeys.people(workspaceId)) ?? NO_PEOPLE;
  if (personIdsOf(message).every((id) => Object.hasOwn(people, id))) return;
  await readLiveHistory(api, client, workspaceId, conversationId, {
    afterSeq: message.seq - 1,
    beforeSeq: message.seq + 1,
    limit: 1,
  });
}
