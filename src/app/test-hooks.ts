import type { QueryClient } from '@tanstack/react-query';

declare global {
  interface Window {
    __laloTest__?: { readonly queryKeys: () => readonly (readonly unknown[])[] };
  }
}

/**
 * Read-only hooks for end-to-end tests (TRD 9.5, Q2). Installed only when /config.json has
 * features.testHooks: true, which the config check rejects in staging and production. Keys only
 * (organization and conversation IDs, a search text later), never cached data.
 */
export function installTestHooks(queryClient: QueryClient): void {
  window.__laloTest__ = Object.freeze({
    queryKeys: () =>
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => structuredClone(query.queryKey)),
  });
}
