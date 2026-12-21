/**
 * One promise chain per key (a conversation): the dispatcher applies the events of one conversation one after another,
 * so a gap fill finishes before the next event of that conversation is applied ("one gap-fill request", F5 e2e).
 * Different keys run independently. A failing task does not stop the chain.
 */
export interface SerialQueue {
  run(key: string, task: () => Promise<void> | void): Promise<void>;
  readonly size: number;
}

export function createSerialQueue(onError: (error: unknown) => void): SerialQueue {
  const tails = new Map<string, Promise<void>>();
  return {
    run(key, task) {
      const previous = tails.get(key) ?? Promise.resolve();
      const next = previous.then(task).catch(onError);
      tails.set(key, next);
      void next.then(() => {
        if (tails.get(key) === next) tails.delete(key); // idle keys leave the map
      });
      return next;
    },
    get size() {
      return tails.size;
    },
  };
}
