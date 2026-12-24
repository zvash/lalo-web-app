import { useSyncExternalStore } from 'react';
import { searchGate } from './search-gate';

/** Seconds until searches go out again after a 429, or 0. The component renders once per second only while it waits. */
export function useSearchPause(): number {
  return useSyncExternalStore(searchGate.subscribe, searchGate.secondsLeft);
}
