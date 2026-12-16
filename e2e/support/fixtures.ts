import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';
import en from '../../src/shared/i18n/locales/en.json' with { type: 'json' };
import fa from '../../src/shared/i18n/locales/fa.json' with { type: 'json' };

/**
 * Shared fixtures for end-to-end tests (TRD section 9.5).
 *
 * - `t(key)` returns the UI string in the project's language, so one test checks both
 *   English (LTR) and Persian (RTL). Find elements by role and accessible name.
 * - `expectNoA11yViolations()` runs axe with the WCAG 2.2 AA rules.
 * - Every test fails if the page reports a CSP violation or an uncaught error.
 */
type Messages = typeof en;
const catalogs: Record<string, Messages> = { en, fa };

type Translate = (key: string, values?: Record<string, string | number>) => string;

function translator(locale: string): Translate {
  const catalog = catalogs[locale.split('-')[0] ?? 'en'] ?? en;
  return (key, values = {}) => {
    const raw = key
      .split('.')
      .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], catalog);
    if (typeof raw !== 'string') throw new Error(`Missing UI string: ${key}`);
    return raw.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name] ?? ''));
  };
}

interface Fixtures {
  t: Translate;
  isRtl: boolean;
  expectNoA11yViolations: (page: Page) => Promise<void>;
}

export const test = base.extend<Fixtures>({
  t: async ({ locale }, use) => {
    await use(translator(locale ?? 'en-US'));
  },
  isRtl: async ({ locale }, use) => {
    await use((locale ?? 'en-US').startsWith('fa'));
  },
  // Playwright needs the empty pattern for a fixture without dependencies.
  // eslint-disable-next-line no-empty-pattern
  expectNoA11yViolations: async ({}, use) => {
    await use(async (page) => {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const summary = results.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
      }));
      expect(summary).toEqual([]);
    });
  },
  page: async ({ page }, use) => {
    const problems: string[] = [];
    // Collect CSP violations inside the page (they do not always reach the console).
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (event) => {
        const store = ((window as unknown as { __csp?: string[] }).__csp ??= []);
        store.push(`${event.violatedDirective} ${event.blockedURI}`);
      });
    });
    page.on('pageerror', (error) => problems.push(`pageerror: ${error.name}: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console: ${message.text()}`);
    });

    await use(page);

    const csp = await page
      .evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? [])
      .catch(() => []);
    expect([...problems, ...csp.map((c) => `csp: ${c}`)]).toEqual([]);
  },
});

export { expect };
