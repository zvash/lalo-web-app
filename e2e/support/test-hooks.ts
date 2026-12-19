import type { BrowserContext, Page } from '@playwright/test';

/** Serves the real /config.json with features.testHooks = true (TRD 9.5, Q2). */
export async function enableTestHooks(context: BrowserContext): Promise<void> {
  await context.route('**/config.json', async (route) => {
    const response = await route.fetch();
    const config: unknown = await response.json();
    if (typeof config !== 'object' || config === null)
      throw new Error('config.json is not an object');
    const features =
      'features' in config && typeof config.features === 'object' ? config.features : {};
    await route.fulfill({
      response,
      json: { ...config, features: { ...features, testHooks: true } },
    });
  });
}

/** The cache keys of the page (keys only). */
export function cachedKeys(page: Page): Promise<unknown[][]> {
  return page.evaluate(() => {
    const hooks = (window as unknown as { __laloTest__?: { queryKeys: () => unknown[][] } })
      .__laloTest__;
    if (hooks === undefined) throw new Error('Call enableTestHooks(context) before page.goto().');
    return hooks.queryKeys().map((key) => [...key]);
  });
}

export function hasOrgKeys(keys: unknown[][], orgId: string): boolean {
  return keys.some((key) => key[0] === 'org' && key[1] === orgId);
}
