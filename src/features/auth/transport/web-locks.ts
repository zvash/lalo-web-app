import { AuthUnavailableError, type LockPort } from '../model/ports';
const LOCK_WAIT_MS = 30_000; // never wait for ever behind a stuck tab

export function createWebLocks(): LockPort {
  if (!('locks' in navigator)) {
    // Only very old browsers or an insecure origin (not https, not localhost) lack the API.
    console.warn('Web Locks API is missing; token refresh is coordinated in this tab only.');
    return new InTabLock(); // the same FIFO queue as the test fake, for one tab
  }
  return {
    async withLock(name, task) {
      try {
        return await navigator.locks.request(
          name,
          { mode: 'exclusive', signal: AbortSignal.timeout(LOCK_WAIT_MS) },
          () => task(),
        );
      } catch (error) {
        // The signal only limits the WAIT; once granted, the lock is held until `task` settles.
        if (
          error instanceof DOMException &&
          (error.name === 'TimeoutError' || error.name === 'AbortError')
        ) {
          throw new AuthUnavailableError();
        }
        throw error;
      }
    },
  };
}
class InTabLock implements LockPort {
  readonly #tails = new Map<string, Promise<unknown>>();
  withLock<T>(name: string, task: () => Promise<T>): Promise<T> {
    const previous = this.#tails.get(name) ?? Promise.resolve();
    const run = previous.then(task);
    this.#tails.set(
      name,
      run.catch(() => undefined),
    ); // a failed holder still releases the lock
    return run;
  }
}
