import { test, expect } from '../support/fixtures';
import { FakeApi, ACME } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openAcmeAs } from '../support/auth-flow';
test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
test('ORG-19: organization pages hide profile names', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  for (const path of ['', '/settings', '/members']) {
    await page.goto((path === '/settings' ? '/o/' + ACME.id : '/w/' + ACME.workspaceId) + path);
    await expect(page.getByTestId('sidebar').getByText('@mehmet')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(api.profile.displayName);
    await expect(page.locator('body')).not.toContainText(api.profile.fullName);
    await expectNoA11yViolations(page);
  }
});
test('ORG-17: validates names, handles conflicts and saves only the username', async ({
  context,
  page,
  t,
  expectNoA11yViolations,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 409/);
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page.getByRole('button', { name: t('names.open') }).click();
  const user = page.getByLabel(t('names.username'), { exact: true });
  const save = page.getByRole('button', { name: t('names.save'), exact: true });
  await expectNoA11yViolations(page);
  for (const [value, key] of [
    ['Me', 'SIZE'],
    ['me..k', 'PATTERN'],
  ] as const) {
    await user.fill(value);
    await save.click();
    await expect(page.getByText(t('fields.username.' + key))).toBeVisible();
  }
  await user.fill('mehmet');
  await page.getByLabel(t('names.nickname')).fill('A\u200B');
  await save.click();
  await expect(page.getByText(t('fields.nickname.VISIBLE'))).toBeVisible();
  expect(api.members.requests).toHaveLength(0);
  await expectNoA11yViolations(page);
  await page.getByLabel(t('names.nickname')).clear();
  await user.fill('olivia');
  await save.click();
  await expect(page.getByText(t('fields.username.USERNAME_TAKEN'))).toBeVisible();
  await user.fill('mehmet.k');
  await save.click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(
    page.locator('span:dir(ltr)').getByText('@mehmet.k', { exact: true }).first(),
  ).toBeVisible();
  expect(api.members.requests.at(-1)?.body).toEqual({ username: 'mehmet.k' });
});
test('ORG-18: Persian nickname and clearing it update the sidebar', async ({
  context,
  page,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  for (const nickname of ['مهمت', '']) {
    await page.getByRole('button', { name: t('names.open') }).click();
    await page.getByLabel(t('names.nickname')).fill(nickname);
    await page.getByRole('button', { name: t('names.save'), exact: true }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    const label = page.getByTestId('sidebar').getByText(nickname || '@mehmet', { exact: true });
    await expect(label).toBeVisible();
    expect(await label.evaluate((el) => el.matches(':dir(rtl)'))).toBe(Boolean(nickname));
    expect(api.members.requests.at(-1)?.body).toEqual({ nickname });
    await expectNoA11yViolations(page);
  }
});
