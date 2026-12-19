import type { LockPort } from '@/features/auth';
// fake-locks.ts — FIFO per lock name, like navigator.locks in exclusive mode.
export class FakeLocks implements LockPort {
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
