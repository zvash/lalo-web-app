import { expect, test } from './support/fixtures';

import { FakeApi } from './support/fake-api';
import { TOKEN } from './support/fake-invitations';
test.beforeEach(async ({ context }) => {
  await new FakeApi().install(context);
});
test.describe('invitation link (ORG-05, ORG-06)', () => {
  test('removes the token from the URL before the page renders', async ({ page, t }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      requests.push(`${request.url()} ${request.headers().referer ?? ''}`);
    });

    await page.goto(`/invite#${TOKEN}`);

    await expect(
      page.getByRole('heading', {
        name: t('invite.previewTitle', { inviter: 'Olivia', org: 'تیم نمونه' }),
      }),
    ).toBeVisible();
    expect(new URL(page.url()).hash).toBe('');
    expect(page.url()).not.toContain(TOKEN);

    expect(
      requests.some(
        (line) => line.includes(TOKEN) && !line.endsWith('/v1/invitations/' + TOKEN + ' '),
      ),
    ).toBe(false);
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
  await expect(
    page.getByRole('heading', {
      name: t('invite.previewTitle', { inviter: 'Olivia', org: 'تیم نمونه' }),
    }),
  ).toBeVisible();
  const second = await context.newPage();
  await second.goto('/invite');
  await expect(
    second.getByRole('heading', {
      name: t('invite.previewTitle', { inviter: 'Olivia', org: 'تیم نمونه' }),
    }),
  ).toBeVisible();
  for (const tab of [page, second]) expect(tab.url()).not.toContain(TOKEN);
});
