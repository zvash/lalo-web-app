import { expect, it } from 'vitest';
import { createSeenEvents, EVENT_ID_MEMORY } from './event-id-lru';

it('FQA-08: a repeated eventId is reported once', () => {
  const seen = createSeenEvents();
  expect(seen.remember('a')).toBe(true);
  expect(seen.remember('a')).toBe(false);
});

it('TRD 7.8.5: keeps the last 2,000 IDs; the least recently seen goes first', () => {
  const seen = createSeenEvents();
  for (let i = 0; i < EVENT_ID_MEMORY; i++) seen.remember(`e${String(i)}`);
  seen.remember('e0'); // seen again: now the newest
  seen.remember('new'); // pushes out e1, the least recently seen
  expect(seen.size).toBe(EVENT_ID_MEMORY);
  expect(seen.remember('e0')).toBe(false);
  expect(seen.remember('e1')).toBe(true);
});
