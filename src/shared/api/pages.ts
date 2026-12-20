import type { InfiniteData } from '@tanstack/react-query';
import type { CursorPage } from './models';

/**
 * Write a server answer into every loaded page of an infinite query (D2). Returns `data` itself when no item
 * matched, so TanStack sees no change.
 */
export function replaceInPages<T, P>(
  data: InfiniteData<CursorPage<T>, P> | undefined,
  same: (item: T) => boolean,
  next: T,
): InfiniteData<CursorPage<T>, P> | undefined {
  if (data === undefined) return undefined;
  const pages = data.pages.map((page) => {
    if (!page.items.some(same)) return page;
    return { ...page, items: page.items.map((item) => (same(item) ? next : item)) };
  });
  return pages.some((page, index) => page !== data.pages[index]) ? { ...data, pages } : data;
}
