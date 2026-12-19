import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi } from '../support/fake-api';
import { signIn } from '../support/auth-flow';
test('NFR-11: no token, code or state in app URLs, the console or the address bar', async ({
  context,
  page,
  t,
}) => {
  const appUrls: string[] = [];
  context.on('request', (request) => {
    if (request.url().startsWith('http://127.0.0.1:4173')) appUrls.push(request.url()); // app + /v1
  });
  const consoleTexts: string[] = [];
  page.on('console', (message) => consoleTexts.push(message.text()));
  await context.clock.install({ time: new Date('2026-12-16T09:00:00Z') });
  const keycloak = new FakeKeycloak();
  await keycloak.install(context);
  await new FakeApi().install(context);

  await signIn(page, t);
  await context.clock.fastForward('04:00'); // include a refresh
  await expect.poll(() => keycloak.refreshCount()).toBe(1);
  await expect
    .poll(() =>
      page.evaluate(
        (token) => localStorage.getItem('lalo.auth.v1')?.includes(token ?? 'missing'),
        keycloak.latestAccessToken,
      ),
    )
    .toBe(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: t('home.signedInTitle') })).toBeVisible();

  expect(page.url()).toBe('http://127.0.0.1:4173/');
  for (const secret of keycloak.secrets) {
    expect(appUrls.some((url) => url.includes(secret))).toBe(false);
    expect(consoleTexts.some((text) => text.includes(secret))).toBe(false);
  }
  // The PKCE verifier and state are gone after the callback (TRD 10.7).
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((key) => key.startsWith('oidc.'))).toEqual([]);
});
