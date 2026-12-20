import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi } from '../support/fake-api';
import { signIn, expectSignedIn } from '../support/auth-flow';
test('USR-02: saves the names and the time zone', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  await api.install(context);
  await signIn(page, t);
  await page.getByRole('link', { name: t('shell.profile') }).click();
  await expect(page.getByRole('heading', { level: 1, name: t('profile.title') })).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByLabel(t('profile.displayName')).fill('Memo');
  await page.getByLabel(t('profile.timeZone')).selectOption('Asia/Tehran');
  const saved = page.waitForRequest(
    (request) => request.method() === 'PATCH' && request.url().endsWith('/v1/me'),
  );
  await page.getByRole('button', { name: t('orgSettings.save') }).click();
  expect((await saved).postDataJSON()).toEqual({ displayName: 'Memo', timeZone: 'Asia/Tehran' }); // never locale (Q1)
  await expect(page.getByRole('status')).toContainText(t('profile.saved'));
  await expectNoA11yViolations(page);
  await page.getByRole('link', { name: t('shell.back') }).click();
  await expectSignedIn(page);
  await expect(page.getByText('Memo', { exact: true })).toHaveCount(0);
  await expect(page.getByText('@mehmet', { exact: true })).toBeVisible();
});

test('USR-02: a Persian display name keeps its own direction', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  await new FakeApi().install(context);
  await signIn(page, t);
  await page.goto('/settings/profile');
  const field = page.getByLabel(t('profile.displayName'));
  await field.fill('Memo');
  await expect(page.locator('input[name=displayName]:dir(ltr)')).toBeVisible();
  await field.fill('مهمت');
  await expect(
    page.locator('label:dir(ltr)').filter({ hasText: t('profile.displayName') }),
  ).toBeVisible();
  await expectNoA11yViolations(page);
  await expect(field).toHaveAttribute('dir', 'auto');
  expect(await field.evaluate((el) => el.matches(':dir(rtl)'))).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr'); // the UI does not mirror (Q1)
});
