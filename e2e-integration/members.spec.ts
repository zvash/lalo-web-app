import { test, expect } from '../e2e/support/fixtures';
import { profileOf, workspaceIdBySlug } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';
test('ORG-19 (integration): Olivia sees membership names in their own direction', async ({
  page,
  request,
  t,
  expectNoA11yViolations,
}) => {
  const owner = 'olivia@acme.test';
  const id = await workspaceIdBySlug(request, owner, 'acme-design');
  await signInOnKeycloak(page, t, owner);
  await page.goto('/w/' + id + '/members');
  const main = page.getByRole('main');
  await expect(main.locator('span:dir(rtl)').filter({ hasText: 'احمد' })).toBeVisible();
  await expect(main.locator('span:dir(ltr)').filter({ hasText: '@mehmet' })).toBeVisible();
  for (const email of ['ahmed@acme.test', 'mehmet@acme.test']) {
    const profile = await profileOf(request, email);
    await expect(main.getByText(email, { exact: true })).toBeVisible();
    for (const name of [profile.fullName, profile.displayName])
      if (name) await expect(page.getByText(name, { exact: true })).toHaveCount(0);
  }
  await expectNoA11yViolations(page);
});
test('ORG-07 (integration): Mehmet sees no email addresses or status filter', async ({
  page,
  request,
  t,
  expectNoA11yViolations,
}) => {
  const email = 'mehmet@acme.test';
  const id = await workspaceIdBySlug(request, email, 'acme-design');
  await signInOnKeycloak(page, t, email);
  await page.goto('/w/' + id + '/members');
  const main = page.getByRole('main');
  await expect(main.getByText('@mehmet', { exact: true })).toBeVisible();
  await expect(main).not.toContainText(/\S+@\S+\.\S+/);
  await expect(main.getByRole('combobox', { name: t('members.show') })).toHaveCount(0);
  await expectNoA11yViolations(page);
});
