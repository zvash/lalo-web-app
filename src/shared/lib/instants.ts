// src/shared/lib/instants.ts
const UTC_INSTANT = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z$/;

/** RFC 3339 UTC as text that sorts by time: always nine fraction digits (E14). */
function sortable(iso: string): string | null {
  const match = UTC_INSTANT.exec(iso);
  return match === null ? null : `${match[1] ?? ''}.${(match[2] ?? '').padEnd(9, '0')}`;
}

/** Negative when a is earlier than b. Keeps the backend's microseconds (Date.parse keeps only milliseconds). */
export function compareInstants(a: string, b: string): number {
  const left = sortable(a);
  const right = sortable(b);
  if (left === null || right === null) return Date.parse(a) - Date.parse(b); // another offset form: ms are enough
  return left < right ? -1 : left > right ? 1 : 0;
}
