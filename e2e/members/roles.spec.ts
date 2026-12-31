import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi, ACME } from '../support/fake-api';
import { cachedKeys, enableTestHooks, hasOrgKeys } from '../support/test-hooks';
import { openAcmeAs } from '../support/auth-flow';
test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
test('ORG-09: an Admin removes a Member after confirming; focus goes to the heading', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'ADMIN', '/members');
  await page.getByRole('button', { name: t('members.removeOf', { name: 'Sara' }) }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: t('common.cancel') })).toBeFocused();
  const bdi = dialog.locator('h2 bdi').first();
  await expect(bdi).toHaveText('Sara');
  await expectNoA11yViolations(page);
  await dialog.getByRole('button', { name: t('members.removeConfirm') }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('listitem').filter({ hasText: 'Sara' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: t('members.title') })).toBeFocused();
});

test('ORG-08: change roles without reloading and handle LAST_OWNER', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of 409/);
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'OWNER', '/members');
  const main = page.getByRole('main');
  const dialog = page.getByRole('dialog');
  const change = (name: string) =>
    main.getByRole('button', { name: t('members.changeRoleOf', { name }) });
  await expect(change('احمد')).toBeVisible();
  await expect(change('@mehmet')).toHaveCount(0);
  await change('احمد').click();
  await expect(dialog.locator('bdi:dir(rtl)')).toHaveText('احمد');
  await expectNoA11yViolations(page);
  const save = dialog.getByRole('button', { name: t('members.roleSave') });
  await save.click();
  await expect(dialog).toBeHidden();
  expect(api.members.requests).toHaveLength(1);
  await change('احمد').click();
  await dialog.getByRole('radio', { name: t('roles.MEMBER') }).check();
  api.members.problemNext = { status: 409, code: 'LAST_OWNER' };
  await save.click();
  await expect(dialog.getByRole('alert')).toHaveText(t('errors.LAST_OWNER'));
  await expect(main.locator('li').filter({ hasText: 'احمد' })).toContainText(t('roles.ADMIN'));
  await expectNoA11yViolations(page);
  await save.click();
  await expect(dialog).toBeHidden();
  expect(api.members.requests.at(-1)?.body).toEqual({ role: 'MEMBER' });
  await expect(main.locator('li').filter({ hasText: 'احمد' })).toContainText(t('roles.MEMBER'));
  await expect(page.getByRole('status').filter({ has: page.locator('[data-kind]') })).toContainText(
    t('members.roleChanged', { name: 'احمد', role: t('roles.MEMBER') }),
  );
  await change('Sara').click();
  await dialog.getByRole('radio', { name: t('roles.OWNER') }).check();
  const sara = api.members.list.find((m) => m.username === 'sara');
  if (!sara) throw new Error('Missing fixture');
  api.members.changeNicknameOf(sara.userId, 'Sara K');
  await save.click();
  await expect(main.locator('li').filter({ hasText: 'Sara K' })).toContainText(t('roles.OWNER'));
  expect(api.members.requests.filter((r) => r.method === 'GET')).toHaveLength(1);
});
test('ORG-09: losing admin rights hides private fields and controls', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of 403/);
  const api = new FakeApi();
  api.members.forbidNext = true;
  await api.install(context);
  await openAcmeAs(page, api, t, 'ADMIN', '/members');
  const main = page.getByRole('main');
  await expect(main.getByRole('button', { name: t('members.remove') })).toHaveCount(1);
  await expect(main.getByRole('button', { name: t('members.changeRole') })).toHaveCount(0);
  await main.getByRole('button', { name: t('members.removeOf', { name: 'Sara' }) }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: t('members.removeConfirm') }).click();
  await expect(dialog.getByRole('alert')).toHaveText(t('errors.FORBIDDEN'));
  await expectNoA11yViolations(page);
  await page.keyboard.press('Escape');
  await expect(main.getByRole('button', { name: t('members.remove') })).toHaveCount(0);
  await expect(main).not.toContainText('@acme.test');
});
for (const role of ['MEMBER', 'OWNER'] as const) {
  test(
    'ORG-10: leave as ' + role,
    async ({ context, page, t, expectNoA11yViolations, allowConsoleErrors }) => {
      allowConsoleErrors(/status of 409/);
      const api = new FakeApi();
      api.members.list.splice(0, 1);
      await api.install(context);
      await enableTestHooks(context);
      await openAcmeAs(page, api, t, role, '/settings');
      await page.getByRole('button', { name: t('leave.open') }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expectNoA11yViolations(page);
      await dialog.getByRole('button', { name: t('leave.confirm'), exact: true }).click();
      if (role === 'OWNER') {
        await expect(dialog.getByRole('alert')).toHaveText(t('errors.LAST_OWNER'));
      } else {
        await expect(page).toHaveURL(/\/workspaces$/);
        await expect(page.getByRole('status')).toContainText(t('access.left', { org: ACME.name }));
        expect(hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(false);
      }
      await expectNoA11yViolations(page);
    },
  );
}
