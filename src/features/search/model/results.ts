import type { MessageHit, SearchPages } from '@/shared/api';

/** Every loaded hit once. Pages are live: a new message can move a hit from page 1 to page 2 (backend TRD 9.2). */
export function hitsOf(data: SearchPages): readonly MessageHit[] {
  const seen = new Set<string>();
  return data.pages.flatMap((page) =>
    page.items.filter((hit) => {
      if (seen.has(hit.messageId)) return false;
      seen.add(hit.messageId);
      return true;
    }),
  );
}
