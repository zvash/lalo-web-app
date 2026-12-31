import { createSeenEvents, type SeenEvents } from './event-id-lru';
import type { WorkspaceEvent } from './events';

/** At most this many events wait during a reconciliation; more means the REST refresh is stuck (Q22). */
export const MAX_HELD_EVENTS = 2_000;

export interface Intake {
  /** A parsed workspace event: drop a repeat, hold it while reconciling, else dispatch it at once. */
  accept(event: WorkspaceEvent): void;
  /** Start holding events (TRD 7.8.5 step 1). */
  hold(): void;
  /** Dispatch the held events in arrival order, then stop holding (TRD 7.8.5 step 6). */
  release(): void;
  /** Forget held events (the socket closed: the next reconciliation covers them). IDs stay remembered. */
  discard(): void;
  readonly holding: boolean;
  readonly duplicates: number;
}

export interface IntakeOptions {
  readonly dispatch: (event: WorkspaceEvent) => void;
  /** Called once when more than MAX_HELD_EVENTS wait. The caller reconnects; the held events are dropped. */
  readonly onOverflow: () => void;
  readonly seen?: SeenEvents;
  readonly maxHeld?: number;
}

/** TRD 7.8.5 intake after parsing: dedupe by eventId, buffer during reconciliation, dispatch in order. */
export function createIntake(options: IntakeOptions): Intake {
  const seen = options.seen ?? createSeenEvents();
  const maxHeld = options.maxHeld ?? MAX_HELD_EVENTS;
  let held: WorkspaceEvent[] | null = null; // null: not holding
  let duplicates = 0;
  return {
    accept(event) {
      if (!seen.remember(event.eventId)) {
        duplicates += 1;
        return;
      }
      if (held === null) {
        options.dispatch(event);
        return;
      }
      held.push(event);
      if (held.length > maxHeld) {
        held = [];
        options.onOverflow();
      }
    },
    hold() {
      held ??= [];
    },
    release() {
      const events = held ?? [];
      held = null;
      for (const event of events) options.dispatch(event);
    },
    discard() {
      held = null;
    },
    get holding() {
      return held !== null;
    },
    get duplicates() {
      return duplicates;
    },
  };
}
