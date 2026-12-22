import { useSyncExternalStore } from 'react';

/** The main pointer is a finger: a phone, or a tablet without a mouse or a trackpad (TRD 8.5, F7 Q5). */
const QUERY = '(pointer: coarse)';

function subscribe(onChange: () => void): () => void {
  const list = window.matchMedia(QUERY);
  list.addEventListener('change', onChange);
  return () => {
    list.removeEventListener('change', onChange);
  };
}

export function useCoarsePointer(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
}
