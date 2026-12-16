import { expect, test } from './support/fixtures';

test.describe('app start', () => {
  test('shows the start page in the browser language with the right direction', async ({
    page,
    t,
    isRtl,
    expectNoA11yViolations,
  }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1, name: t('home.title') })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', isRtl ? 'rtl' : 'ltr');
    await expect(page.locator('html')).toHaveAttribute('lang', isRtl ? 'fa' : 'en');
    await expectNoA11yViolations(page);
  });

  test('switches the UI language and direction without a reload', async ({ page, t, isRtl }) => {
    await page.goto('/');
    const target = isRtl ? 'en' : 'fa';

    await page.getByLabel(t('preferences.language')).selectOption(target);

    await expect(page.locator('html')).toHaveAttribute('dir', target === 'fa' ? 'rtl' : 'ltr');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', target);
  });

  test('sends the production security headers', async ({ request }) => {
    const response = await request.get('/');
    const csp = response.headers()['content-security-policy'] ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
    expect(response.headers()['referrer-policy']).toBe('no-referrer');
  });

  test('shows a not-found page for unknown routes', async ({ page, t }) => {
    await page.goto('/no/such/page');
    await expect(page.getByRole('heading', { name: t('notFound.title') })).toBeVisible();
  });
});
