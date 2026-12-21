import type { ParseKeys } from 'i18next';

/**
 * Notices for the notification area (TRD 7.9, 8.8, 8.10). Plain TypeScript outside React, like AuthSession;
 * React reads it with useSyncExternalStore. A notice keeps an i18n key and values, not a finished string,
 * so <Trans> can isolate a name with <bdi> when it renders. Values can hold user content (an organization name): memory only, never
 * logged, and cleared at sign-out (main.tsx).
 */
export type NoticeKind = 'info' | 'success' | 'error';
export interface NoticeInput {
  readonly kind: NoticeKind;
  readonly key: ParseKeys;
  /** F6: numbers too, so `count` picks the plural form (i18next ignores a string count). */
  readonly values?: Readonly<Record<string, string | number>>;
}
export interface Notice extends NoticeInput {
  readonly id: number;
}
export interface NotificationStore {
  notify(input: NoticeInput): number;
  dismiss(id: number): void;
  clear(): void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => readonly Notice[];
}

const MAX_NOTICES = 3;
/** Info and success close by themselves; errors stay until dismissed (Q12, WCAG 2.2.1). */
export const AUTO_CLOSE_MS = 8_000;

export function createNotificationStore(): NotificationStore {
  let notices: readonly Notice[] = [];
  let nextId = 1;
  const listeners = new Set<() => void>();
  const emit = (): void => {
    for (const listener of listeners) listener();
  };
  const dismiss = (id: number): void => {
    const next = notices.filter((notice) => notice.id !== id);
    if (next.length === notices.length) return;
    notices = next; // a NEW array: useSyncExternalStore compares snapshots by reference
    emit();
  };
  return {
    notify(input) {
      // Ten failed requests with the same text show one notice.
      const same = notices.find(
        (notice) =>
          notice.key === input.key &&
          JSON.stringify(notice.values) === JSON.stringify(input.values),
      );
      if (same !== undefined) return same.id;
      const notice: Notice = { ...input, id: nextId++ };
      notices = [...notices, notice].slice(-MAX_NOTICES);
      if (input.kind !== 'error') {
        const id = notice.id;
        setTimeout(() => {
          dismiss(id);
        }, AUTO_CLOSE_MS);
      }
      emit();
      return notice.id;
    },
    dismiss,
    clear() {
      if (notices.length === 0) return;
      notices = [];
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => notices,
  };
}

/** The app's store. Tests create their own with createNotificationStore(). */
export const notifications = createNotificationStore();
export const notify = (input: NoticeInput): number => notifications.notify(input);
