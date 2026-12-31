import { isApiError } from '@/shared/api';
import { backoffDelay, RECONNECT_BACKOFF } from '@/shared/lib/backoff';
import { decideAfterClose } from '../model/close-policy';
import {
  statusOf,
  type ConnectionPhase,
  type ConnectionSnapshot,
  type ConnectionStatus,
} from '../model/connection-state';
import {
  parseFrame,
  type WorkspaceEvent,
  type ParsedFrame,
  type SessionReady,
} from '../model/events';
import { createIntake, type Intake } from '../model/intake';
import type {
  Clock,
  FetchTicket,
  LifecycleSignals,
  OpenSocket,
  RealtimeSocket,
  TimerHandle,
} from './ports';

export const READY_TIMEOUT_MS = 10_000; // TRD 7.8.2: no session.ready within 10 s → close
export const LIVE_RESET_MS = 60_000; // TRD 7.8.2: `attempt` resets after 60 s live
export const TICK_MS = 5_000; // TRD 7.8.4: the drift timer
export const SLEEP_LATE_MS = 30_000; // TRD 7.8.4: a tick more than 30 s late = the device slept
export const HIDDEN_RECONCILE_MS = 60_000; // TRD 7.8.4: visible again after > 60 s hidden → reconcile
export const FROZEN_RECONNECT_MS = 30_000; // Q10: resumed after > 30 s frozen → like a wake-up
export const TICKET_REFUSED_RETRY_MS = 60_000; // Q22: a 4xx on the ticket (not 408/429) retries slowly
const CLIENT_CLOSE = 1000; // the only close code this client sends

export interface RealtimeClientDeps {
  readonly fetchTicket: FetchTicket;
  readonly openSocket: OpenSocket;
  readonly socketUrl: (ticket: string) => string;
  readonly clock: Clock;
  readonly random: () => number;
  readonly signals: LifecycleSignals;
  /** An workspace event after parse, dedupe and the reconciliation hold (TRD 7.8.5). */
  readonly dispatch: (event: WorkspaceEvent) => void;
  /** TRD 7.8.5 steps 2–5. `ready` is null when a live socket reconciles (the tab was hidden > 60 s). */
  readonly reconcile: (ready: SessionReady | null, signal: AbortSignal) => Promise<void>;
  /** session.revoked or close 4001: start the session end flow (TRD 7.2.5). */
  readonly onSessionEnded: () => void;
  /** A frame that failed parsing: count it, and reload its conversation over REST (TRD 7.10). */
  readonly onInvalidFrame?: (frame: Extract<ParsedFrame, { kind: 'invalid' }>) => void;
  /** A reconciliation step failed. The client goes live anyway (Q22). */
  readonly onReconcileError?: (error: unknown) => void;
}

/**
 * The connection state machine of TRD 7.8.2 (diagram in plan section 4.3). Plain TypeScript: no React, and every
 * outside effect goes through `deps`, so a unit test drives it with a fake clock, fake sockets and fake signals.
 *
 * One rule keeps it correct: every attempt has a generation number. Callbacks of an older attempt (a late ticket
 * response, the close event of a socket we already gave up) see a different number and do nothing.
 */
export class RealtimeClient {
  readonly #deps: RealtimeClientDeps;
  readonly #intake: Intake;
  readonly #listeners = new Set<() => void>();
  #snapshot: ConnectionSnapshot = {
    phase: 'idle',
    status: 'idle',
    retryAt: null,
    reason: null,
    downSince: null,
  };
  #phase: ConnectionPhase = 'idle';
  #generation = 0;
  #attempt = 0; // failures in a row (TRD 7.8.2)
  #socket: RealtimeSocket | null = null;
  #ticketAbort: AbortController | null = null;
  #reconcileAbort: AbortController | null = null;
  #timer: TimerHandle | null = null; // the retry timer or the session.ready timeout
  #liveTimer: TimerHandle | null = null; // resets `attempt` after 60 s live
  #tick: TimerHandle | null = null;
  #lastTick = 0;
  #hiddenAt: number | null = null;
  #frozenAt: number | null = null;
  #shutdownDelayMs: number | null = null; // from server.shutdown, for the coming close
  #ticketAllowedAt = 0;
  #retryAt: number | null = null;
  #reason: string | null = null;
  #everLive = false;
  #socketLive = false;
  #downSince: number | null = null;
  #unlisten: (() => void) | null = null;

  constructor(deps: RealtimeClientDeps) {
    this.#deps = deps;
    this.#intake = createIntake({
      dispatch: deps.dispatch,
      onOverflow: () => {
        this.#fail('overflow');
      },
    });
  }

  /** For useSyncExternalStore: both are stable functions, and the snapshot object changes only on a change. */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };
  readonly getSnapshot = (): ConnectionSnapshot => this.#snapshot;

  /** Repeated events dropped so far (diagnostics and tests). */
  get duplicates(): number {
    return this.#intake.duplicates;
  }

  /** After GET /v1/me (TRD 7.8.2). A second call while running does nothing. */
  start(): void {
    if (this.#phase !== 'idle' && this.#phase !== 'stopped') return;
    const { clock, signals } = this.#deps;
    this.#attempt = 0;
    this.#everLive = false;
    this.#reason = null;
    this.#unlisten = signals.listen({
      online: () => {
        this.#onOnline();
      },
      offline: () => {
        this.#onOffline();
      },
      visible: () => {
        this.#onVisible();
      },
      hidden: () => {
        this.#hiddenAt = clock.now();
      },
      freeze: () => {
        this.#frozenAt = clock.now();
      },
      resume: () => {
        this.#onResume();
      },
    });
    this.#lastTick = clock.now();
    this.#tick = clock.setInterval(() => {
      this.#onTick();
    }, TICK_MS);
    this.#connect();
  }

  /** Sign-out, session end, unmount. Idempotent. Nothing runs after it. */
  stop(reason: string | null = null): void {
    if (this.#phase === 'stopped') return;
    this.#endAttempt();
    if (this.#tick !== null) this.#deps.clock.clearInterval(this.#tick);
    this.#tick = null;
    this.#unlisten?.();
    this.#unlisten = null;
    this.#reason = reason;
    this.#set('stopped');
  }

  /** "Try now" in the banner (Q8): skip the rest of the waiting time. */
  retryNow(): void {
    if (this.#phase !== 'waiting') return;
    this.#endAttempt();
    this.#connect();
  }

  // ---- one attempt: ticket → socket → session.ready → reconcile → live ----

  #connect(): void {
    if (!this.#deps.signals.isOnline()) {
      this.#set('offline'); // TRD 7.8.3: never ask for a ticket while offline
      return;
    }
    // A user retry or a browser event can skip local backoff, never the server's deadline.
    const remaining = this.#ticketAllowedAt - this.#deps.clock.now();
    if (remaining > 0) {
      this.#wait(remaining, 'ticket-rate-limited');
      return;
    }
    const generation = ++this.#generation;
    const abort = new AbortController();
    this.#ticketAbort = abort;
    this.#set('ticket');
    this.#deps.fetchTicket(abort.signal).then(
      ({ ticket }) => {
        if (generation !== this.#generation) return;
        try {
          this.#open(generation, ticket);
        } catch {
          // A browser exception may contain the full URL. Never pass it to the reporter.
          if (generation === this.#generation) this.#fail('socket-open-failed');
        }
      },
      (error: unknown) => {
        if (generation === this.#generation) this.#ticketFailed(error);
      },
    );
  }

  #ticketFailed(error: unknown): void {
    this.#ticketAbort = null;
    if (!this.#deps.signals.isOnline()) {
      this.#set('offline');
      return;
    }
    const status = isApiError(error) ? error.status : 0;
    if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
      this.#wait(TICKET_REFUSED_RETRY_MS, 'ticket-refused'); // a fast repeat cannot help (Q22)
      return;
    }
    // TRD 7.8.3: 429 and 503 wait max(Retry-After, backoff); a network error or 5xx waits the backoff.
    const retryAfter = isApiError(error) ? (error.retryAfterMs ?? 0) : 0;
    this.#ticketAllowedAt = this.#deps.clock.now() + retryAfter;
    const reason =
      status === 429 ? 'ticket-rate-limited' : status === 503 ? 'unavailable' : 'ticket-failed';
    this.#wait(Math.max(retryAfter, this.#nextBackoff()), reason);
  }

  #open(generation: number, ticket: string): void {
    const { clock, openSocket, socketUrl } = this.#deps;
    this.#ticketAbort = null;
    this.#shutdownDelayMs = null;
    this.#set('connecting');
    // The ticket goes only into this URL (TRD 10.8): never log it, never keep it. A retry gets a new one.
    this.#socket = openSocket(socketUrl(ticket), {
      onOpen: () => {
        if (generation !== this.#generation) return;
        this.#set('awaitingReady');
        this.#timer = clock.setTimeout(() => {
          this.#timer = null;
          if (generation === this.#generation) this.#fail('ready-timeout');
        }, READY_TIMEOUT_MS);
      },
      onMessage: (data) => {
        if (generation === this.#generation) this.#onFrame(generation, data);
      },
      onClose: (code) => {
        if (generation === this.#generation) this.#onClose(code);
      },
    });
  }

  #onFrame(generation: number, data: unknown): void {
    const frame = parseFrame(data);
    if (frame.kind === 'invalid') {
      this.#deps.onInvalidFrame?.(frame);
      return;
    }
    if (frame.kind === 'unknown') return; // TRD 7.8.6: ignore unknown types
    const { event } = frame;
    if (event.type === 'session.ready') {
      if (this.#phase === 'awaitingReady') void this.#reconcile(generation, event.data);
      return;
    }
    if (event.type === 'server.shutdown') {
      this.#shutdownDelayMs = event.data.reconnectAfterMs; // for the coming close (TRD 7.8.3)
      return;
    }
    if (event.type === 'session.revoked') {
      this.#deps.onSessionEnded();
      return;
    }
    if (this.#phase === 'awaitingReady') return; // nothing comes before session.ready (backend TRD 10.1)
    this.#intake.accept(event);
  }

  async #reconcile(generation: number, ready: SessionReady | null): Promise<void> {
    if (this.#timer !== null) this.#deps.clock.clearTimeout(this.#timer); // the session.ready timeout
    this.#timer = null;
    const abort = new AbortController();
    this.#reconcileAbort = abort;
    this.#intake.hold(); // TRD 7.8.5 step 1
    this.#set('reconciling');
    try {
      await this.#deps.reconcile(ready, abort.signal); // steps 2–5
    } catch (error) {
      if (generation !== this.#generation || abort.signal.aborted) return;
      this.#deps.onReconcileError?.(error); // Q22: go live anyway; the failed queries are stale
    }
    if (generation !== this.#generation || abort.signal.aborted) return; // closed meanwhile
    this.#reconcileAbort = null;
    this.#intake.release(); // step 6: replay the held events
    this.#goLive();
  }

  #goLive(): void {
    if (!this.#socketLive) {
      this.#socketLive = true;
      this.#everLive = true;
      this.#liveTimer = this.#deps.clock.setTimeout(() => {
        this.#liveTimer = null;
        this.#attempt = 0; // TRD 7.8.2
      }, LIVE_RESET_MS);
    }
    this.#reason = null;
    this.#set('live');
  }

  #onClose(code: number): void {
    this.#socket = null; // already closed: #endAttempt must not close it again
    const shutdownDelayMs = this.#shutdownDelayMs;
    this.#endAttempt();
    // Q11: after server.shutdown every close (also 1006) is a restart, except the two that are not about the server.
    const restart = code === 1012 || (shutdownDelayMs !== null && code !== 4001 && code !== 4003);
    const action = decideAfterClose(restart ? 1012 : code, {
      attempt: this.#attempt,
      shutdownDelayMs,
      random: this.#deps.random,
    });
    if (action.kind === 'stop-session-ended') {
      this.stop(action.reason);
      this.#deps.onSessionEnded();
      return;
    }
    if (action.kind === 'reconnect' && !restart) this.#attempt += 1; // 1012 is not a failure (TRD 7.8.3)
    this.#wait(action.delayMs, action.reason);
  }

  /** Give up this attempt (no ready in time, too many held events): close it and retry with backoff. */
  #fail(reason: string): void {
    this.#endAttempt();
    this.#wait(this.#nextBackoff(), reason);
  }

  #wait(delayMs: number, reason: string): void {
    const { clock } = this.#deps;
    this.#reason = reason;
    this.#retryAt = clock.now() + delayMs;
    this.#timer = clock.setTimeout(() => {
      this.#timer = null;
      this.#retryAt = null;
      this.#connect(); // TRD 7.8.2: waiting → ticket when the timer fires (and the browser is online)
    }, delayMs);
    this.#set('waiting');
  }

  /** Full-jitter backoff for this failure, then count it (TRD 7.8.3: 1, 2, 4 … 30 s ceilings, at least 250 ms). */
  #nextBackoff(): number {
    const delay = backoffDelay(this.#attempt, { ...RECONNECT_BACKOFF, random: this.#deps.random });
    this.#attempt += 1;
    return delay;
  }

  /** End everything of the current attempt. Bumping the generation silences its late callbacks. */
  #endAttempt(): void {
    const { clock } = this.#deps;
    this.#generation += 1;
    this.#ticketAbort?.abort();
    this.#ticketAbort = null;
    this.#reconcileAbort?.abort();
    this.#reconcileAbort = null;
    if (this.#timer !== null) clock.clearTimeout(this.#timer);
    this.#timer = null;
    if (this.#liveTimer !== null) clock.clearTimeout(this.#liveTimer);
    this.#liveTimer = null;
    const socket = this.#socket;
    this.#socket = null;
    socket?.close(CLIENT_CLOSE);
    this.#intake.discard(); // the next session.ready reconciles over REST anyway
    this.#socketLive = false;
    this.#retryAt = null;
  }

  // ---- liveness without application pings (TRD 7.8.4) ----

  #onTick(): void {
    const now = this.#deps.clock.now();
    const late = now - this.#lastTick - TICK_MS;
    this.#lastTick = now;
    if (late > SLEEP_LATE_MS) this.#wake('sleep');
  }

  /** The device slept or the tab was frozen: the server has closed the socket long ago. Start over at once. */
  #wake(reason: string): void {
    if (this.#phase === 'stopped' || this.#phase === 'idle' || this.#phase === 'offline') return;
    this.#endAttempt();
    this.#attempt = 0;
    this.#reason = reason;
    this.#connect();
  }

  #onOnline(): void {
    if (this.#phase !== 'offline' && this.#phase !== 'waiting') return;
    this.#endAttempt();
    this.#attempt = 0; // TRD 7.8.4: reconnect at once
    this.#connect();
  }

  #onOffline(): void {
    if (this.#phase === 'stopped' || this.#phase === 'idle') return;
    this.#endAttempt();
    this.#set('offline');
  }

  #onVisible(): void {
    const hiddenFor = this.#hiddenAt === null ? 0 : this.#deps.clock.now() - this.#hiddenAt;
    this.#hiddenAt = null;
    if (hiddenFor <= HIDDEN_RECONCILE_MS) return;
    if (this.#phase === 'live')
      void this.#reconcile(this.#generation, null); // the socket may look fine (TRD 7.8.4)
    else this.retryNow(); // Q10: someone is looking: do not wait out a long backoff
  }

  #onResume(): void {
    const frozenFor = this.#frozenAt === null ? 0 : this.#deps.clock.now() - this.#frozenAt;
    this.#frozenAt = null;
    if (frozenFor > FROZEN_RECONNECT_MS) this.#wake('resume');
  }

  #set(phase: ConnectionPhase): void {
    this.#phase = phase;
    const status: ConnectionStatus = statusOf(phase, {
      everLive: this.#everLive,
      socketLive: this.#socketLive,
    });
    if (status === 'live' || status === 'stopped' || status === 'idle') this.#downSince = null;
    else this.#downSince ??= this.#deps.clock.now();
    const next: ConnectionSnapshot = {
      phase,
      status,
      retryAt: phase === 'waiting' ? this.#retryAt : null,
      reason: this.#reason,
      downSince: this.#downSince,
    };
    const prev = this.#snapshot;
    if (
      prev.phase === next.phase &&
      prev.status === next.status &&
      prev.retryAt === next.retryAt &&
      prev.reason === next.reason &&
      prev.downSince === next.downSince
    )
      return; // useSyncExternalStore: same object when nothing changed
    this.#snapshot = next;
    for (const listener of this.#listeners) listener();
  }
}
