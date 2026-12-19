import { test, expect } from '../e2e/support/fixtures';
import { displayNameOf } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';

test('ID-03: with the real Keycloak, two tabs refresh once and both keep working', async ({
  page,
  context,
  t,
  request,
  guardPage,
  expectNoA11yViolations,
}) => {
  const email = 'mehmet@acme.test';
  const name = await displayNameOf(request, email);
  let count = 0;
  context.on('request', (req) => {
    if (
      req.url().endsWith('/openid-connect/token') &&
      new URLSearchParams(req.postData() ?? '').get('grant_type') === 'refresh_token'
    )
      count++;
  });
  await context.clock.install();
  await signInOnKeycloak(page, t, email);
  const second = await context.newPage();
  await guardPage(second);
  await second.goto('/');
  await expect(second.getByText(name, { exact: true })).toBeVisible();
  expect(count).toBe(0);
  await context.clock.fastForward('04:00');
  await expect.poll(() => count).toBe(1);
  // Wait for the rotated set to reach storage before reloading. Only a boolean leaves the page.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const stored: unknown = JSON.parse(localStorage.getItem('lalo.auth.v1') ?? 'null');
        return (
          typeof stored === 'object' &&
          stored !== null &&
          'expiresAt' in stored &&
          typeof stored.expiresAt === 'number' &&
          stored.expiresAt > Date.now() + 240000
        );
      }),
    )
    .toBe(true);
  await Promise.all([page.reload(), second.reload()]);
  for (const tab of [page, second]) {
    await expect(tab.getByText(name, { exact: true })).toBeVisible();
    await expectNoA11yViolations(tab);
  }
  expect(count).toBe(1);
});
