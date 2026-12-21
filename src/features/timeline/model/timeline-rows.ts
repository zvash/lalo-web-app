// src/features/timeline/model/timeline-rows.ts
import type { Seq } from '@/shared/lib/seq';
import type { TimelineRow } from './timeline-row';
import type { TimelineWindow } from './timeline-window';

export interface RowContext {
  readonly meId: string;
  /** Q12: my read position when the conversation opened; null = no marker. */
  readonly unreadAfterSeq: Seq | null;
  /** 'YYYY-MM-DD' in the profile time zone (createDayKey) and the divider text (createDayFormatter). */
  readonly dayKey: (iso: string) => string;
  readonly dayLabel: (iso: string) => string;
}
export const GROUP_GAP_MS = 5 * 60_000; // Q22

function sameRow(a: TimelineRow, b: TimelineRow): boolean {
  const keys = Object.keys(b);
  return (
    keys.length === Object.keys(a).length &&
    keys.every((key) => Object.is(Reflect.get(a, key), Reflect.get(b, key)))
  );
}
const sameList = (a: readonly TimelineRow[], b: readonly TimelineRow[]) =>
  a.length === b.length && a.every((row, i) => row === b[i]);

/**
 * One builder per mounted timeline (useState in the component, Step 8.1). It remembers the rows it built last time and
 * returns the same object for a row whose fields did not change — by key, so a prepend does not change the old rows
 * (structural sharing compares by index, E2). The same rows give the same array.
 */
export function createRowBuilder(): (
  window: TimelineWindow,
  ctx: RowContext,
) => readonly TimelineRow[] {
  let previousRows = new Map<string, TimelineRow>();
  let previousResult: readonly TimelineRow[] = [];

  return (window, ctx) => {
    const rows: TimelineRow[] = [];
    let day: string | null = null;
    let before: {
      readonly senderId: string | null;
      readonly at: number;
      readonly system: boolean;
    } | null = null;
    let unreadPlaced = false;

    const add = (row: TimelineRow) => {
      const old = previousRows.get(row.key);
      rows.push(old !== undefined && sameRow(old, row) ? old : row);
    };
    const divideDays = (iso: string) => {
      const key = ctx.dayKey(iso);
      if (key === day) return;
      add({ kind: 'day', key: `day-${key}`, label: ctx.dayLabel(iso) });
      day = key;
      before = null; // a new day starts a new sender group
    };
    const continues = (senderId: string | null, at: number, system: boolean) =>
      !system &&
      before !== null &&
      !before.system &&
      before.senderId === senderId &&
      at - before.at < GROUP_GAP_MS;

    for (const m of window.messages) {
      divideDays(m.createdAt);
      if (!unreadPlaced && ctx.unreadAfterSeq !== null && m.seq > ctx.unreadAfterSeq) {
        add({ kind: 'unread', key: 'unread' });
        unreadPlaced = true;
        before = null;
      }
      const at = Date.parse(m.createdAt);
      const system = m.kind !== 'USER';
      add({
        kind: 'message',
        key: m.id,
        messageId: m.id,
        seq: m.seq,
        senderId: m.senderId,
        system,
        systemEvent: m.system,
        text: m.text,
        createdAt: m.createdAt,
        edited: m.editedAt !== null,
        deleted: m.deletedAt !== null,
        isOwn: m.senderId === ctx.meId,
        status: 'sent',
        errorCode: null,
        continuesGroup: continues(m.senderId, at, system),
      });
      before = { senderId: m.senderId, at, system };
    }

    // TRD 7.6: pending rows are always last. While the window is away from the live end they would sit after old
    // messages, so they wait until the window touches the end again (Q6 moves it there before a send).
    if (!window.hasNewer)
      for (const p of window.pending) {
        divideDays(p.createdAt);
        const at = Date.parse(p.createdAt);
        add({
          kind: 'message',
          key: p.clientMessageId,
          messageId: null,
          seq: null,
          senderId: ctx.meId,
          system: false,
          systemEvent: null,
          text: p.text,
          createdAt: p.createdAt,
          edited: false,
          deleted: false,
          isOwn: true,
          status: p.state,
          errorCode: p.error,
          continuesGroup: continues(ctx.meId, at, false),
        });
        before = { senderId: ctx.meId, at, system: false };
      }

    previousRows = new Map(rows.map((row) => [row.key, row]));
    if (!sameList(previousResult, rows)) previousResult = rows;
    return previousResult;
  };
}
