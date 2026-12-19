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

  api.removedFrom.add(ACME.id); // an Owner removed this person
  await page.clock.fastForward('01:05'); // ['org', ACME.id] is now stale (60 s), C2
  await page.getByRole('button', { name: new RegExp(ACME.name) }).click();
  await page.getByRole('link', { name: GLOBEX.name }).click();
  await expectSignedIn(page, GLOBEX);
  await page.goBack(); // Acme again: stale → refetch → 403

  await expect(page).toHaveURL(/\/orgs$/);
  await expect(page.getByRole('status')).toContainText(t('access.lost', { org: ACME.name }));
  expect(hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(false);
  expect(hasOrgKeys(await cachedKeys(page), GLOBEX.id)).toBe(true);
  await expect(page.getByRole('link', { name: ACME.name })).toHaveCount(0); // the picker list is fresh
  expect(await page.evaluate(() => localStorage.getItem('lalo.ui.lastOrg.v1') ?? '')).not.toContain(
    ACME.id,
  );
  await expectNoA11yViolations(page);
});
