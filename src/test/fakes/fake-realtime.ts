import { ApiError } from '@/shared/api';
import type {
  Clock,
  FetchTicket,
  LifecycleHandlers,
  LifecycleSignals,
  OpenSocket,
  RealtimeSocket,
  SocketCallbacks,
  TimerHandle,
} from '@/features/realtime';

/**
 * Fakes for the real-time state machine (plan Step 0.3). Time moves only when the test says so.
 * Backend analogy: a fake Clock injected into a scheduler, so a test can say "60 seconds later".
 */
export class FakeClock implements Clock {
  #now = 1_000_000;
  #nextId = 1;
  readonly #timers = new Map<number, { at: number; every: number | null; callback: () => void }>();

  readonly now = () => this.#now;
  readonly setTimeout = (callback: () => void, ms: number): TimerHandle =>
    this.#add(callback, ms, null);
  readonly setInterval = (callback: () => void, ms: number): TimerHandle =>
    this.#add(callback, ms, ms);
  readonly clearTimeout = (handle: TimerHandle) => {
    this.#timers.delete(handle);
  };
  readonly clearInterval = (handle: TimerHandle) => {
    this.#timers.delete(handle);
  };

  /** Time passes normally: every timer that comes due fires, in order. */
  advance(ms: number): void {
    const end = this.#now + ms;
    for (;;) {
      const due = [...this.#timers.entries()]
        .filter(([, t]) => t.at <= end)
        .sort(([, a], [, b]) => a.at - b.at)[0];
      if (due === undefined) break;
      const [id, timer] = due;
      this.#now = Math.max(this.#now, timer.at);
      if (timer.every === null) this.#timers.delete(id);
      else timer.at = this.#now + timer.every;
      timer.callback();
    }
    this.#now = end;
  }

  /** The laptop slept: time jumps and no timer fires. The next advance() fires late timers once, like a browser. */
  sleep(ms: number): void {
    this.#now += ms;
  }

  get pendingTimers(): number {
    return this.#timers.size;
  }

  #add(callback: () => void, ms: number, every: number | null): TimerHandle {
    const id = this.#nextId++;
    this.#timers.set(id, { at: this.#now + ms, every, callback });
    return id;
  }
}

export class FakeSocket implements RealtimeSocket {
  /** The code the CLIENT closed with, or null. */
  closedWith: number | null = null;
  readonly url: string;
  readonly #callbacks: SocketCallbacks;

  constructor(url: string, callbacks: SocketCallbacks) {
    this.url = url;
    this.#callbacks = callbacks;
  }
  /** Like a browser, close() also fires `close` — the client must ignore it (generation check). */
  close(code = 1005): void {
    this.closedWith = code;
    this.#callbacks.onClose(code);
  }
  /** The server accepted the upgrade. */
  open(): void {
    this.#callbacks.onOpen();
  }
  /** The server sends one text frame. */
  send(frame: unknown): void {
    this.#callbacks.onMessage(typeof frame === 'string' ? frame : JSON.stringify(frame));
  }
  /** The server (or the network) closed the socket. 1006 = no close frame, also a refused upgrade. */
  serverClose(code: number): void {
    this.#callbacks.onClose(code);
  }
  get ticket(): string | null {
    return new URL(this.url).searchParams.get('ticket');
  }
}

export class FakeSockets {
  readonly all: FakeSocket[] = [];
  readonly open: OpenSocket = (url, callbacks) => {
    const socket = new FakeSocket(url, callbacks);
    this.all.push(socket);
    return socket;
  };
  get last(): FakeSocket {
    const socket = this.all.at(-1);
    if (socket === undefined) throw new Error('No socket was opened');
    return socket;
  }
}

export class FakeSignals implements LifecycleSignals {
  online = true;
  #handlers: LifecycleHandlers | null = null;
  readonly isOnline = () => this.online;
  readonly listen = (handlers: LifecycleHandlers) => {
    this.#handlers = handlers;
    return () => {
      this.#handlers = null;
    };
  };
  emit(name: keyof LifecycleHandlers): void {
    this.#handlers?.[name]();
  }
  goOffline(): void {
    this.online = false;
    this.emit('offline');
  }
  goOnline(): void {
    this.online = true;
    this.emit('online');
  }
  get listening(): boolean {
    return this.#handlers !== null;
  }
}

/** POST /v1/realtime/tickets. Queue failures in `failures`; otherwise every call gets a new ticket. */
export class FakeTickets {
  readonly issued: string[] = [];
  readonly signals: AbortSignal[] = [];
  readonly failures: ApiError[] = [];
  readonly fetch: FetchTicket = (signal) => {
    this.signals.push(signal);
    const failure = this.failures.shift();
    if (failure !== undefined) return Promise.reject(failure);
    const ticket = `t${String(this.issued.length)}`.padEnd(43, 'x'); // 43 base64url characters
    this.issued.push(ticket);
    return Promise.resolve({ ticket });
  };
}

export const ticketError = (status: number, retryAfterSeconds: number | null = null) =>
  new ApiError({
    status,
    code:
      status === 429
        ? 'RATE_LIMITED'
        : status === 503
          ? 'REALTIME_UNAVAILABLE'
          : `HTTP_${String(status)}`,
    title: 'ticket',
    retryAfterMs: retryAfterSeconds === null ? null : retryAfterSeconds * 1_000,
  });

/** Let resolved promises run (the ticket response, the reconcile). Real time, not the fake clock. */
export const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
