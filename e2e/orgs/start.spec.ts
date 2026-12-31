import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi, ACME, GLOBEX } from '../support/fake-api';
import { signIn, expectSignedIn } from '../support/auth-flow';

test('USR-04: start opens the remembered organization after a reload', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  await new FakeApi().install(context);
  await signIn(page, t);
  await page.goto('/workspaces');
  await page.getByRole('link').filter({ hasText: GLOBEX.name }).click();
  await expectSignedIn(page, GLOBEX);
  await page.goto('/');
  await expectSignedIn(page, GLOBEX);
  await expectNoA11yViolations(page);
});
test('USR-04: a person without organizations sees the picker with Create organization', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  api.orgs = [];
  await api.install(context);
  await page.goto('/');
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expect(page).toHaveURL('/workspaces');
  await expect(page.getByRole('heading', { name: t('orgs.emptyTitle') })).toBeVisible();
  await expect(page.getByRole('link', { name: t('orgs.create') })).toHaveAttribute(
    'href',
    '/orgs/new',
  );
  await expectNoA11yViolations(page);
});
test('USR-04: picker lists organizations and roles across pages', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  api.pageSize = 1;
  const name = 'شرکت آزمایشی';
  api.orgs = [{ ...ACME }, { ...GLOBEX, name }];
  await api.install(context);
  await signIn(page, t);
  await page.goto('/workspaces');
  await expect(
    page.locator('span[dir=auto]:dir(ltr)').filter({ hasText: ACME.name }),
  ).toBeVisible();
  await expect(page.getByText(t('roles.OWNER'))).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: t('orgs.showMore') }).click();
  await expect(page.locator('span[dir=auto]:dir(rtl)').filter({ hasText: name })).toBeVisible();
  await expect(page.getByText(t('roles.MEMBER'))).toBeVisible();
  await expectNoA11yViolations(page);
});
