import type { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * Resolves when no mounted component uses a query under `queryKey` any more. `router.navigate()` resolves when the
 * router has the new location, but React may still show the old page for a moment (it renders the change as a
 * transition). A mounted page that loses its cache entries fetches them again at once, and asks for a conversation or
 * an organization that is gone (TRD 7.9).
 */
export function whenUnobserved(client: QueryClient, queryKey: QueryKey): Promise<void> {
  const cache = client.getQueryCache();
  // Disabled observers count too: they build the entry again when their component renders.
  const observed = () => cache.findAll({ queryKey }).some((q) => q.getObserversCount() > 0);
  if (!observed()) return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(limit);
      stop();
      resolve();
    };
    const stop = cache.subscribe((event) => {
      if (event.type === 'observerRemoved' && !observed()) finish();
    });
    // Never block the exit: another screen may use the entry on purpose.
    const limit = setTimeout(finish, MAX_WAIT_MS);
  });
}
const MAX_WAIT_MS = 1_000;
