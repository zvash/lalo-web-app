import { ErrorCodes, isApiError } from './problem';

/**
 * One gate for both searches (TRD 7.3, F8 Q9, K6). The server counts member and message searches of a person in one
 * bucket: 30 a minute (backend TRD 9.6). After a 429 the gate closes until `Retry-After` is over. Typing goes on, but
 * no search leaves the browser meanwhile; then the newest one goes out by itself. Plain TypeScript outside React,
 * like notifications.ts.
 */
export interface SearchGate {
  /** Resolves when a search may go out; rejects when `signal` aborts first (the person typed on). */
  readonly ready: (signal: AbortSignal) => Promise<void>;
  readonly close: (forMs: number) => void;
  /** Whole seconds until the gate opens; 0 = open. Changes once per second, so React can read it. */
  readonly secondsLeft: () => number;
  readonly subscribe: (listener: () => void) => () => void;
  /** Sign-out: another person has another bucket. */
  readonly clear: () => void;
}

export function createSearchGate(): SearchGate {
  let opensAt = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  const listeners = new Set<() => void>();
  const secondsLeft = () => Math.max(0, Math.ceil((opensAt - Date.now()) / 1_000));

  function tick() {
    if (secondsLeft() === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    for (const listener of [...listeners]) listener();
  }
  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }
  return {
    secondsLeft,
    subscribe,
    close(forMs) {
      opensAt = Math.max(opensAt, Date.now() + forMs);
      timer ??= setInterval(tick, 1_000);
      tick();
    },
    clear() {
      opensAt = 0;
      tick();
    },
    ready(signal) {
      if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
      if (secondsLeft() === 0) return Promise.resolve();
      return new Promise((resolve, reject) => {
        const stop = subscribe(() => {
          if (secondsLeft() > 0) return;
          done();
          resolve();
        });
        const onAbort = () => {
          done();
          reject(new DOMException('Aborted', 'AbortError'));
        };
        function done() {
          stop();
          signal.removeEventListener('abort', onAbort);
        }
        signal.addEventListener('abort', onAbort);
      });
    },
  };
}

/** The app's gate. Tests create their own with createSearchGate(). */
export const searchGate = createSearchGate();

/** The server always sends Retry-After with a 429 (backend TRD 9.6). Without one: the length of its interval. */
const DEFAULT_WAIT_MS = 60_000;

/**
 * Run one search request through the gate. A 429 closes the gate and is thrown on: TanStack Query then repeats the
 * query after Retry-After (shouldRetryQuery, queryRetryDelay), as TRD 7.3 says for reads.
 */
export async function throughSearchGate<T>(
  signal: AbortSignal,
  request: () => Promise<T>,
  gate: SearchGate = searchGate,
): Promise<T> {
  await gate.ready(signal);
  try {
    return await request();
  } catch (error) {
    if (isApiError(error) && error.is(ErrorCodes.RATE_LIMITED))
      gate.close(error.retryAfterMs ?? DEFAULT_WAIT_MS);
    throw error;
  }
}
