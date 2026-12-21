// src/features/conversations/model/neighbour.ts
/** TRD 8.8: the conversation above (-1) or below (+1) in the sidebar order; the first one when none is open. */
export function neighbour(
  ids: readonly string[],
  current: string | null,
  step: -1 | 1,
): string | null {
  if (ids.length === 0) return null;
  const index = current === null ? -1 : ids.indexOf(current);
  if (index === -1) return ids[0] ?? null;
  const next = ids[Math.min(ids.length - 1, Math.max(0, index + step))];
  return next === undefined || next === current ? null : next;
}
