import { expect, test } from './support/fixtures';

/**
 * TRD section 10.5: the invitation token lives only in the URL fragment, and the app removes
 * it at once. It must never reach the address bar history, a request URL or a Referer.
 */
const TOKEN = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcde';

test.describe('invitation link (ORG-05, ORG-06)', () => {
  test('removes the token from the URL before the page renders', async ({ page, t }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      requests.push(`${request.url()} ${request.headers().referer ?? ''}`);
    });

    await page.goto(`/invite#${TOKEN}`);

    await expect(page.getByRole('heading', { name: t('invite.foundTitle') })).toBeVisible();
    expect(new URL(page.url()).hash).toBe('');
    expect(page.url()).not.toContain(TOKEN);
    // Until milestone F3 calls the preview API, no request may contain the token.
    expect(requests.filter((line) => line.includes(TOKEN))).toEqual([]);
  });

  test('keeps the token out of browser history', async ({ page }) => {
    await page.goto('/');
    await page.goto(`/invite#${TOKEN}`);
    await page.goBack();
    await page.waitForURL((url) => url.pathname === '/');
    // Go forward to the invitation entry: it must not contain the token any more.
    // Schedule the navigation, so the evaluate call returns before the page changes.
    await page.evaluate(() => {
      setTimeout(() => {
        history.forward();
      }, 0);
    });
    await page.waitForURL((url) => url.pathname === '/invite');
    expect(page.url()).not.toContain(TOKEN);
  });

  test('rejects a malformed token and still removes it', async ({ page, t }) => {
    await page.goto('/invite#short');
    await expect(page.getByRole('heading', { name: t('invite.invalidTitle') })).toBeVisible();
    expect(new URL(page.url()).hash).toBe('');
  });
});

test('ORG-05: another tab can finish the invitation', async ({ page, context, t }) => {
  await page.goto('/invite#' + TOKEN);
  await expect(page.getByRole('heading', { name: t('invite.foundTitle') })).toBeVisible();
  const second = await context.newPage();
  await second.goto('/invite');
  await expect(second.getByRole('heading', { name: t('invite.foundTitle') })).toBeVisible();
  for (const tab of [page, second]) expect(tab.url()).not.toContain(TOKEN);
});
