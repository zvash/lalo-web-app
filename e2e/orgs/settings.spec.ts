import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi, ACME } from '../support/fake-api';
import { signIn } from '../support/auth-flow';
test('ORG-02: an Admin renames the organization and cannot edit the short name', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  if (!api.orgs[0]) throw new Error('Missing fixture');
  api.orgs[0].role = 'ADMIN';
  await api.install(context);
  await signIn(page, t);
  await page.getByRole('link', { name: t('shell.settings') }).click();

  const slug = page.getByLabel(t('orgForm.slug'));
  await expect(slug).toHaveAttribute('readonly', '');
  await expect(slug).toHaveAccessibleDescription(t('orgSettings.slugOwnerOnly'));
  await expectNoA11yViolations(page);

  await page.getByLabel(t('orgForm.name'), { exact: true }).fill('Acme Studio');
  await page.getByRole('button', { name: t('orgSettings.save') }).click();
  await expect(page.getByRole('status').filter({ has: page.locator('[data-kind]') })).toContainText(
    t('orgSettings.saved'),
  );
  expect(api.orgPatches.at(-1)).toEqual({ orgId: ACME.id, body: { name: 'Acme Studio' } });
  await expect(page.getByRole('button', { name: /Acme Studio/ })).toBeVisible(); // the switcher, from the cache
  await expectNoA11yViolations(page);
});
test('ORG-02: an Owner can change the short name', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  if (!api.orgs[0]) throw new Error('Missing fixture');
  api.orgs[0].role = 'OWNER';
  await api.install(context);
  await signIn(page, t);
  await page.getByRole('link', { name: t('shell.settings') }).click();

  const slug = page.getByLabel(t('orgForm.slug'));
  await expect(slug).toBeEditable();
  await slug.fill('acme-studio');
  await page.getByRole('button', { name: t('orgSettings.save') }).click();
  await expect(page.getByRole('status').filter({ has: page.locator('[data-kind]') })).toContainText(
    t('orgSettings.saved'),
  );
  expect(api.orgPatches.at(-1)).toEqual({ orgId: ACME.id, body: { slug: 'acme-studio' } });
  await expectNoA11yViolations(page);
});
test('ORG-02: a Member sees read-only settings', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  if (!api.orgs[0]) throw new Error('Missing fixture');
  api.orgs[0].role = 'MEMBER';
  await api.install(context);
  await signIn(page, t);
  await page.getByRole('link', { name: t('shell.settings') }).click();

  await expect(page.getByText(t('orgSettings.readOnly'))).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(3);
  await expect(page.getByRole('textbox').and(page.locator('[readonly]'))).toHaveCount(3);
  await expect(page.getByRole('button', { name: t('orgSettings.save') })).toHaveCount(0);
  await expectNoA11yViolations(page);
});
