import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi, ACME, GLOBEX } from '../support/fake-api';
import { signIn, expectSignedIn } from '../support/auth-flow';
import { enableTestHooks, cachedKeys, hasOrgKeys } from '../support/test-hooks';
test("ID-11: a 403 NOT_A_MEMBER on a query removes the organization's cache and opens the picker with a notice", async ({
  page,
  context,
  t,
  expectNoA11yViolations,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 403/);
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  await api.install(context);
  await enableTestHooks(context);
  await page.clock.install();
  await signIn(page, t); // Acme Design is open and cached
  expect(hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(true);
  expect(
    (await cachedKeys(page)).some((key) => key[0] === 'workspace' && key[1] === ACME.workspaceId),
  ).toBe(true);

  await page.clock.fastForward('01:05'); // ['org', ACME.id] is now stale (60 s), C2
  await page.getByRole('button', { name: new RegExp(ACME.name) }).click();
  await page.getByRole('link', { name: GLOBEX.name }).click();
  await expectSignedIn(page, GLOBEX);
  api.removedFrom.add(ACME.id); // an Owner removed this person
  await page.goBack(); // Acme again: stale → refetch → 403

  await expect(page).toHaveURL(/\/workspaces$/);
  await expect(page.getByRole('status')).toContainText(t('access.lost', { org: ACME.name }));
  expect(hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(false);
  expect(
    (await cachedKeys(page)).some((key) => key[0] === 'workspace' && key[1] === ACME.workspaceId),
  ).toBe(false);
  expect(hasOrgKeys(await cachedKeys(page), GLOBEX.id)).toBe(true);
  await expect(page.getByRole('link', { name: ACME.name })).toHaveCount(0); // the picker list is fresh
  expect(
    await page.evaluate(() => localStorage.getItem('comms.ui.lastWorkspace.v1') ?? ''),
  ).not.toContain(ACME.workspaceId);
  await expectNoA11yViolations(page);
});
test("ID-11: a 403 NOT_A_MEMBER on save removes the organization's cache and opens the picker with a notice", async ({
  page,
  context,
  t,
  expectNoA11yViolations,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 403/);
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  await api.install(context);
  await enableTestHooks(context);

  await signIn(page, t); // Acme Design is open and cached
  expect(hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(true);
  expect(
    (await cachedKeys(page)).some((key) => key[0] === 'workspace' && key[1] === ACME.workspaceId),
  ).toBe(true);

  await page.getByRole('link', { name: t('shell.settings') }).click();
  await page.getByLabel(t('orgForm.name'), { exact: true }).fill('جدید');
  await expect(page.locator('input[name=name]:dir(rtl)')).toBeVisible();
  api.removedFrom.add(ACME.id);
  await page.getByRole('button', { name: t('orgSettings.save') }).click();
  await expect(page).toHaveURL(/\/workspaces$/);
  await expect(page.getByRole('status')).toContainText(t('access.lost', { org: ACME.name }));
  expect(hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(false);
  expect(
    (await cachedKeys(page)).some((key) => key[0] === 'workspace' && key[1] === ACME.workspaceId),
  ).toBe(false);

  await expect(page.getByRole('link', { name: ACME.name })).toHaveCount(0); // the picker list is fresh
  expect(
    await page.evaluate(() => localStorage.getItem('comms.ui.lastWorkspace.v1') ?? ''),
  ).not.toContain(ACME.workspaceId);
  await expectNoA11yViolations(page);
});
