import { test, expect } from '../e2e/support/fixtures';
import { workspaceIdBySlug } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';
test('USR-04 (integration): Olivia lands in Acme Design', async ({
  page,
  t,
  request,
  expectNoA11yViolations,
}) => {
  const acme = await workspaceIdBySlug(request, 'olivia@acme.test', 'acme-design');
  await signInOnKeycloak(page, t, 'olivia@acme.test');
  await expect(page).toHaveURL(new RegExp(`/w/${acme}$`));
  await expect(page.getByRole('button', { name: /Acme Design/ })).toBeVisible();
  await expectNoA11yViolations(page);
});

test('ID-10 (integration): Gus sees only Globex', async ({ page, t, expectNoA11yViolations }) => {
  await signInOnKeycloak(page, t, 'gus@globex.test');
  await page.goto('/workspaces');
  const names = page.getByRole('main').getByRole('listitem');
  await expect(names).toHaveCount(1);
  await expect(names.first()).toContainText('Globex');
  await expectNoA11yViolations(page);
});

test('ID-10 (integration): an Acme link shows Gus the picker with a notice', async ({
  page,
  t,
  request,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of 404/);
  const acme = await workspaceIdBySlug(request, 'olivia@acme.test', 'acme-design');
  await signInOnKeycloak(page, t, 'gus@globex.test');
  await page.goto(`/w/${acme}`);
  await expect(page).toHaveURL(/\/workspaces$/);
  await expect(page.getByRole('status')).toContainText(t('errors.ORGANIZATION_NOT_FOUND'));
  await expectNoA11yViolations(page);
});

for (const { role, email } of [
  { role: 'Owner', email: 'olivia@acme.test' },
  { role: 'Admin', email: 'ahmed@acme.test' },
]) {
  test(`ORG-02 (integration): short name permissions for an ${role}`, async ({
    page,
    t,
    expectNoA11yViolations,
  }) => {
    await signInOnKeycloak(page, t, email);
    await page.getByRole('link', { name: t('shell.settings') }).click();
    const slug = page.getByLabel(t('orgForm.slug'));
    await expect(slug).toHaveValue('acme-design');
    if (role === 'Owner') await expect(slug).toBeEditable();
    else await expect(slug).toHaveAttribute('readonly', '');
    await expectNoA11yViolations(page);
  });
}
