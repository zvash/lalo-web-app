/** Refresh before a request when the access token has 60 s or less left (TRD 7.2.3). */
export const REFRESH_LEAD_MS = 60_000;
/** Extra random lead for the planned refresh, so tabs and devices do not refresh together. */
export const REFRESH_JITTER_MS = 10_000;

export function needsRefresh(expiresAt: number, now: number): boolean {
  return expiresAt - now <= REFRESH_LEAD_MS;
}

/**
 * Milliseconds until the planned refresh: 60–70 s before expiry (Q1, option A).
 * `random` returns a number in [0, 1) and is injected in tests.
 */
export function refreshDelayMs(expiresAt: number, now: number, random: () => number): number {
  const lifetime = expiresAt - now;
  const lead = REFRESH_LEAD_MS + Math.floor(random() * REFRESH_JITTER_MS);
  // A token that lives less than about two leads (a test realm with 60 s tokens) is refreshed at half
  // of its remaining life. Without this the delay would be 0 and the tab would refresh in a loop.
  const safeLead = Math.min(lead, Math.floor(lifetime / 2));
  return Math.max(0, lifetime - safeLead);
}
