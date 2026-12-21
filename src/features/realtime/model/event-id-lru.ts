/** TRD 7.8.5: the last 2,000 event IDs. Events can repeat (backend TRD 10.4); a repeat is dropped. */
export const EVENT_ID_MEMORY = 2_000;

export interface SeenEvents {
  /** True for a new ID (now remembered); false for a repeat. */
  remember(eventId: string): boolean;
  readonly size: number;
}

/** A Set keeps insertion order, so its first entry is the least recently seen ID (an LRU without a library). */
export function createSeenEvents(capacity: number = EVENT_ID_MEMORY): SeenEvents {
  const seen = new Set<string>();
  return {
    remember(eventId) {
      if (seen.delete(eventId)) {
        seen.add(eventId); // seen again: move to the newest end
        return false;
      }
      seen.add(eventId);
      if (seen.size > capacity) {
        const oldest = seen.values().next();
        if (!oldest.done) seen.delete(oldest.value);
      }
      return true;
    },
    get size() {
      return seen.size;
    },
  };
}
