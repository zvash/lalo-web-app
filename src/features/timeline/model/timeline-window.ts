import { type Message, type MessagePage, type MessageChange } from '@/shared/api';
import type { ClientMessageId } from '@/shared/lib/ids';
import { maxSeq, type Seq } from '@/shared/lib/seq';
import type { GapFill } from './gap-fill';

export const MAX_WINDOW_MESSAGES = 600; // TRD 7.4
export const PAGE_SIZE = 50;
export const JUMP_HALF = 25; // TRD 7.6: 25 on each side of the target

export type PendingState = 'sending' | 'retrying' | 'failed';
export interface PendingMessage {
  readonly clientMessageId: ClientMessageId;
  readonly text: string;
  readonly createdAt: string; // local time, for display only
  readonly state: PendingState;
  readonly error: string | null; // ApiError code
}
export interface TimelineWindow {
  readonly messages: readonly Message[]; // confirmed, seq ASC, unique by id
  readonly hasOlder: boolean;
  readonly hasNewer: boolean; // false = the window touches the live end
  readonly pending: readonly PendingMessage[]; // my unconfirmed sends, in send order
  readonly highestSeq: Seq;
}

const ascending = (items: readonly Message[]): readonly Message[] =>
  [...items].sort((a, b) => a.seq - b.seq);
const highestOf = (start: Seq, items: readonly Message[]): Seq =>
  items.reduce((highest, m) => maxSeq(highest, m.seq), start);

/**
 * Merge by id (FQA-08). A higher version wins; an equal version keeps the cached object (E1), so a refetch of the same
 * page changes nothing. Returns `current` itself when nothing changed.
 */
export function mergeMessages(
  current: readonly Message[],
  incoming: readonly Message[],
): readonly Message[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  let changed = false;
  for (const message of incoming) {
    const old = byId.get(message.id);
    if (old !== undefined && old.version >= message.version) continue;
    byId.set(message.id, message);
    changed = true;
  }
  return changed ? ascending([...byId.values()]) : current;
}

/** FQA-08: a confirmed message from any REST source removes my pending item with the same clientMessageId. */
function withoutConfirmed(
  pending: readonly PendingMessage[],
  messages: readonly Message[],
): readonly PendingMessage[] {
  if (pending.length === 0) return pending;
  const confirmed = new Set(messages.map((m) => m.clientMessageId));
  const left = pending.filter((p) => !confirmed.has(p.clientMessageId));
  return left.length === pending.length ? pending : left;
}

/** Put confirmed messages into the window: merge, forget confirmed pending items, raise highestSeq. */
export function settleMessages(
  current: TimelineWindow,
  incoming: readonly Message[],
): TimelineWindow {
  const messages = mergeMessages(current.messages, incoming);
  const pending = withoutConfirmed(current.pending, incoming);
  const highestSeq = highestOf(current.highestSeq, incoming);
  if (
    messages === current.messages &&
    pending === current.pending &&
    highestSeq === current.highestSeq
  )
    return current;
  return { ...current, messages, pending, highestSeq };
}

/** TRD 7.4: at most 600. Trim the side far from the reader and set that side's flag. */
export function trimNewest(w: TimelineWindow): TimelineWindow {
  return w.messages.length <= MAX_WINDOW_MESSAGES
    ? w
    : { ...w, messages: w.messages.slice(0, MAX_WINDOW_MESSAGES), hasNewer: true };
}
export function trimOldest(w: TimelineWindow): TimelineWindow {
  return w.messages.length <= MAX_WINDOW_MESSAGES
    ? w
    : { ...w, messages: w.messages.slice(-MAX_WINDOW_MESSAGES), hasOlder: true };
}

/** TRD 7.6 Open (also "Jump to latest"): the newest page, newest first from the server. Pending items stay. */
export function openWindow(page: MessagePage, previous?: TimelineWindow): TimelineWindow {
  const messages = ascending(page.items);
  return {
    messages,
    hasOlder: page.hasMore,
    hasNewer: false,
    pending: withoutConfirmed(previous?.pending ?? [], messages),
    highestSeq: highestOf(previous?.highestSeq ?? 0, messages),
  };
}

/**
 * Q3: the newest page again for a cached window (every open; F5 polling). When the page reaches back to the window's
 * last message (or holds the whole conversation), merge. Otherwise the gap is larger than one page: start over from the
 * newest page (pending kept). A window away from the live end stays where the reader is; only highestSeq moves.
 */
export function refreshNewest(
  current: TimelineWindow | undefined,
  page: MessagePage,
): TimelineWindow {
  if (current === undefined) return openWindow(page);
  const newest = ascending(page.items);
  if (current.hasNewer) {
    const highestSeq = highestOf(current.highestSeq, newest);
    return highestSeq === current.highestSeq ? current : { ...current, highestSeq };
  }
  const oldestNew = newest[0]?.seq;
  if (oldestNew === undefined) return current;
  const last = current.messages.at(-1)?.seq ?? 0;
  if (oldestNew > last + 1 && page.hasMore) return openWindow(page, current);
  return trimOldest(settleMessages(current, newest));
}

/** TRD 7.6 Load older: prepend. A page for a window that moved meanwhile (a jump) is dropped. */
export function prependOlder(
  current: TimelineWindow,
  page: MessagePage,
  requestedBeforeSeq: Seq,
): TimelineWindow {
  if (current.messages[0]?.seq !== requestedBeforeSeq) return current;
  return trimNewest({ ...settleMessages(current, page.items), hasOlder: page.hasMore });
}

/** TRD 7.6 Load newer: append. A page for a window that moved meanwhile is dropped. */
export function appendNewer(
  current: TimelineWindow,
  page: MessagePage,
  requestedAfterSeq: Seq,
): TimelineWindow {
  if (current.messages.at(-1)?.seq !== requestedAfterSeq) return current;
  return trimOldest({ ...settleMessages(current, page.items), hasNewer: page.hasMore });
}

/**
 * TRD 7.6 Jump to seq (CHT-09): `before` = GET ?beforeSeq=seq+1&limit=25 (newest first, includes seq), `after` =
 * GET ?afterSeq=seq&limit=25 (oldest first). Replaces the window; my pending items stay.
 */
export function jumpWindow(
  current: TimelineWindow | undefined,
  before: MessagePage,
  after: MessagePage,
): TimelineWindow {
  const messages = mergeMessages(ascending(before.items), after.items);
  return {
    messages,
    hasOlder: before.hasMore,
    hasNewer: after.hasMore,
    pending: withoutConfirmed(current?.pending ?? [], messages),
    highestSeq: highestOf(current?.highestSeq ?? 0, messages),
  };
}

export interface Gap {
  readonly afterSeq: Seq; // exclusive bounds, as the API takes them
  readonly beforeSeq: Seq;
}
export interface Applied {
  readonly window: TimelineWindow;
  readonly gap: Gap | null; // non-null: fill (afterSeq, beforeSeq) first, then applyGapFill (Step 3.2)
}

/** TRD 7.6 message.created — also my own confirmed send (Q4, Step 3.1). */
export function applyMessageCreated(
  current: TimelineWindow,
  message: Message,
  previousSeq = message.seq - 1,
): Applied {
  if (current.messages.some((m) => m.id === message.id))
    return { window: settleMessages(current, [message]), gap: null }; // a repeat: version gate only
  if (current.hasNewer) {
    // TRD 7.6: not inserted while the window is away from the live end; the list shows the unread count.
    const highestSeq = maxSeq(current.highestSeq, message.seq);
    const pending = withoutConfirmed(current.pending, [message]);
    return {
      window:
        highestSeq === current.highestSeq && pending === current.pending
          ? current
          : { ...current, highestSeq, pending },
      gap: null,
    };
  }
  const last = current.messages.at(-1)?.seq ?? 0;
  if (message.seq > last && previousSeq <= last)
    return { window: trimOldest(settleMessages(current, [message])), gap: null };
  if (previousSeq > last)
    return {
      window: { ...current, highestSeq: maxSeq(current.highestSeq, message.seq) },
      gap: { afterSeq: last, beforeSeq: message.seq },
    };
  const first = current.messages[0]?.seq;
  // Inside the window's range but missing: insert by seq. Older than the window: not ours to show.
  return {
    window:
      first !== undefined && message.seq > first ? settleMessages(current, [message]) : current,
    gap: null,
  };
}

/**
 * TRD 7.6 message.updated / message.deleted, and the edit and delete answers: only a higher version changes the
 * row. A deleted message keeps its row and its text never comes back (backend TRD 8.3).
 */
export function applyMessagePatch(current: TimelineWindow, change: MessageChange): TimelineWindow {
  const index = current.messages.findIndex((m) => m.id === change.id);
  const old = current.messages[index];
  if (old === undefined || change.version <= old.version) return current;
  const next: Message =
    'deletedAt' in change
      ? { ...old, version: change.version, text: null, deletedAt: change.deletedAt }
      : { ...old, version: change.version, text: change.text, editedAt: change.editedAt };
  const messages = current.messages.slice();
  messages[index] = next;
  return { ...current, messages };
}

/**
 * After a gap fill. `message` is the one that revealed the gap (my confirmed send, or an F5 event).
 * - filled, and the window still reaches the start of the gap: insert everything.
 * - tooLarge (Q5), a failed fill, or a window that moved: keep the reader's place; the live end is now ahead
 *   (hasNewer = true → "Jump to latest").
 */
export function applyGapFill(
  current: TimelineWindow,
  fill: GapFill,
  message: Message | null,
): TimelineWindow {
  const incoming = message === null ? [] : [message];
  const last = current.messages.at(-1)?.seq ?? 0;
  if (fill.kind === 'filled' && !current.hasNewer && last >= fill.afterSeq)
    return trimOldest(settleMessages(current, [...fill.messages, ...incoming]));
  const seen = fill.kind === 'filled' ? [...fill.messages, ...incoming] : incoming;
  return {
    ...current,
    hasNewer: true,
    pending: withoutConfirmed(current.pending, incoming),
    highestSeq: highestOf(current.highestSeq, seen),
  };
}

/**
 * TRD 7.8.5 step 4 (F5): a refetched range brings edits and deletes that kept their seq, which gap detection cannot
 * see. Only messages inside the window's range go in, so a range fetched before a jump never punches holes.
 */
export function refreshRange(current: TimelineWindow, items: readonly Message[]): TimelineWindow {
  const first = current.messages[0]?.seq;
  const last = current.messages.at(-1)?.seq;
  if (first === undefined || last === undefined) return current;
  const inside = items.filter((m) => m.seq >= first && m.seq <= last);
  return inside.length === 0 ? current : settleMessages(current, inside);
}

export function findMessage(w: TimelineWindow | undefined, id: string): Message | undefined {
  return w?.messages.find((m) => m.id === id);
}

/**
 * F7: the message that ↑ in an empty composer edits (CHT-14): my newest confirmed message in the window. Null while a
 * send waits (the person means that one, and it cannot be edited yet) and away from the live end (it is not loaded).
 */
export function lastOwnMessage(w: TimelineWindow | undefined, meId: string): Message | null {
  if (w === undefined || w.hasNewer || w.pending.length > 0) return null;
  return (
    w.messages.findLast(
      (m) => m.kind === 'USER' && m.senderId === meId && m.deletedAt === null && m.text !== null,
    ) ?? null
  );
}

function replaceMessage(
  w: TimelineWindow,
  id: string,
  change: (m: Message) => Message,
): TimelineWindow {
  const index = w.messages.findIndex((m) => m.id === id);
  const old = w.messages[index];
  if (old === undefined) return w;
  const next = change(old);
  if (next === old) return w;
  const messages = w.messages.slice();
  messages[index] = next;
  return { ...w, messages };
}
/** E7: the guess keeps the version, so the server answer (version + 1) passes the gate and replaces it. */
export const applyLocalEdit = (w: TimelineWindow, id: string, text: string, editedAt: string) =>
  replaceMessage(w, id, (m) => (m.deletedAt !== null ? m : { ...m, text, editedAt }));
export const applyLocalDelete = (w: TimelineWindow, id: string, deletedAt: string) =>
  replaceMessage(w, id, (m) => ({ ...m, text: null, deletedAt }));
/** E7: roll back only when nothing newer arrived (the version is still the snapshot's). */
export const restoreMessage = (w: TimelineWindow, snapshot: Message) =>
  replaceMessage(w, snapshot.id, (m) => (m.version === snapshot.version ? snapshot : m));
