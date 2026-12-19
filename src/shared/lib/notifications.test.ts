import { it, expect, vi, afterEach } from 'vitest';
import { createNotificationStore, type NoticeInput } from './notifications';

const input: NoticeInput = { kind: 'info', key: 'home.title' };
afterEach(() => {
  vi.useRealTimers();
});
it('TRD 8.10: info notices close after 8 seconds and errors stay', () => {
  vi.useFakeTimers();
  const store = createNotificationStore();
  store.notify(input);
  store.notify({ kind: 'success', key: 'home.body' });
  const id = store.notify({ kind: 'error', key: 'errors.FORBIDDEN' });
  vi.advanceTimersByTime(7999);
  expect(store.getSnapshot()).toHaveLength(3);
  vi.advanceTimersByTime(1);
  expect(store.getSnapshot().map((item) => item.id)).toEqual([id]);
});
it('TRD 8.10: the same notice twice shows once', () => {
  const store = createNotificationStore();
  expect(store.notify(input)).toBe(store.notify({ ...input }));
  expect(store.getSnapshot()).toHaveLength(1);
});
it('TRD 8.10: at most three notices', () => {
  const store = createNotificationStore();
  for (const org of ['a', 'b', 'c', 'd']) store.notify({ ...input, values: { org } });
  expect(store.getSnapshot().map((item) => item.values?.org)).toEqual(['b', 'c', 'd']);
});
it('TRD 7.2.5: clear() removes every notice', () => {
  const store = createNotificationStore();
  store.notify(input);
  store.clear();
  expect(store.getSnapshot()).toEqual([]);
});
it('TRD 8.10: every change gives a new snapshot', () => {
  const store = createNotificationStore();
  const before = store.getSnapshot();
  const id = store.notify(input);
  const during = store.getSnapshot();
  store.dismiss(id);
  expect(during).not.toBe(before);
  expect(store.getSnapshot()).not.toBe(during);
  expect(during).toHaveLength(1);
});
