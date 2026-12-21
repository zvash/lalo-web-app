// src/shared/lib/page-attention.ts
/** The browser facts the store needs (a port: tests pass a fake). */
export interface AttentionSource {
  readonly visibilityState: () => DocumentVisibilityState;
  readonly hasFocus: () => boolean;
  /** Call `onChange` on visibilitychange, focus and blur; return the unsubscribe. */
  readonly listen: (onChange: () => void) => () => void;
}

export function browserAttentionSource(): AttentionSource {
  return {
    visibilityState: () => document.visibilityState,
    hasFocus: () => document.hasFocus(),
    listen: (onChange) => {
      document.addEventListener('visibilitychange', onChange);
      window.addEventListener('focus', onChange);
      window.addEventListener('blur', onChange);
      return () => {
        document.removeEventListener('visibilitychange', onChange);
        window.removeEventListener('focus', onChange);
        window.removeEventListener('blur', onChange);
      };
    },
  };
}

export interface AttentionStore {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => boolean;
}

/** E6: true while the page is visible AND focused. Listens only while someone subscribes. */
export function createAttentionStore(source: AttentionSource): AttentionStore {
  const read = () => source.visibilityState() === 'visible' && source.hasFocus();
  let snapshot = read();
  let stop: (() => void) | null = null;
  const listeners = new Set<() => void>();
  const update = () => {
    const next = read();
    if (next === snapshot) return;
    snapshot = next;
    for (const listener of listeners) listener();
  };
  return {
    subscribe(listener) {
      if (listeners.size === 0) {
        snapshot = read();
        stop = source.listen(update);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stop?.();
          stop = null;
        }
      };
    },
    getSnapshot: () => snapshot,
  };
}
