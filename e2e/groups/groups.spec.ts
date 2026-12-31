import { test, expect } from '../support/fixtures';
import { ACME, FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openAcmeAs } from '../support/auth-flow';
import { AHMED, GROUP_RELEASE, OLIVIA, SARA } from '../support/chat-data';
import {
  addMember,
  addNasrin,
  choose,
  LEA,
  makeMeCreator,
  NASRIN,
  openDetails,
} from '../support/groups';
import { conversationLeft } from '../support/frames';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

test('GRP-01: a member creates a group with a Persian name and two people; it opens with its first message', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  const groups = page.getByRole('region', { name: t('conversations.groupsTitle') });
  await groups.getByRole('button', { name: t('groups.new') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.createTitle') });
  await dialog.getByRole('textbox', { name: t('groups.name') }).fill('  تیم انتشار 🚀 ');
  await choose(dialog, t, /^Sara/, /^احمد/);
  await expect(
    dialog.getByRole('list', { name: t('groups.picker.selected') }).getByRole('listitem'),
  ).toHaveCount(2);
  await expectNoA11yViolations(page);
  await dialog.getByRole('button', { name: t('groups.create') }).click();

  await expect(page).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveText('تیم انتشار 🚀');
  await expect(heading.locator('span:dir(rtl)')).toHaveCount(1); // the name keeps its own direction
  await expect(page.getByTestId('timeline')).toContainText(
    t('system.groupCreated', { actor: t('people.you') }),
  );
  await expect(groups.getByRole('link', { name: /تیم انتشار/ })).toBeVisible();
  const [create] = api.conversations.groups.requests;
  expect(create?.key).toMatch(UUID);
  expect(create?.body).toEqual({ name: 'تیم انتشار 🚀', memberIds: [SARA, AHMED] }); // normalized
  await expectNoA11yViolations(page);
});

test('GRP-01: a lost answer is retried with the same Idempotency-Key and makes one group', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/ERR_CONNECTION_RESET/);
  const api = new FakeApi();
  api.conversations.groups.loseNextResponses = 1; // the server creates the group; the answer is lost
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page.getByRole('button', { name: t('groups.new') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.createTitle') });
  await dialog.getByRole('textbox', { name: t('groups.name') }).fill('Launch');
  await choose(dialog, t, /^Sara/);
  await dialog.getByRole('button', { name: t('groups.create') }).click();
  await expect(page).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  const [first, retry] = api.conversations.groups.requests;
  expect(api.conversations.groups.requests).toHaveLength(2);
  expect(retry?.key).toBe(first?.key); // the replay answered the retry (backend TRD 9.1)
  expect(api.conversations.list.filter((c) => c.name === 'Launch')).toHaveLength(1);
  await expect(page.getByRole('navigation').getByRole('link', { name: /Launch/ })).toHaveCount(1);
});

test('GRP-02, GRP-03, GRP-04: name rules, a full group and a person who left meanwhile', async ({
  page,
  context,
  expectNoA11yViolations,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of (409|422)/);
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page.getByRole('button', { name: t('groups.new') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.createTitle') });
  const name = dialog.getByRole('textbox', { name: t('groups.name') });
  await name.fill('x'.repeat(81));
  await dialog.getByRole('button', { name: t('groups.create') }).click();
  await expect(dialog.getByText(t('fields.groupName.SIZE'))).toBeVisible();
  await expect(dialog.getByText(t('fields.people.SIZE'))).toBeVisible();
  await expect(name).toBeFocused();
  await expectNoA11yViolations(page);
  expect(api.conversations.groups.requests).toHaveLength(0);

  await name.fill('🚀'.repeat(80)); // 80 code points are fine
  await choose(dialog, t, /^Olivia/, /^Sara/);
  api.conversations.groups.maxMembers = 2; // GRP-03: an operator lowered the limit
  await dialog.getByRole('button', { name: t('groups.create') }).click();
  await expect(dialog.getByRole('alert')).toHaveText(t('groups.full', { max: 100 }));
  await expectNoA11yViolations(page);

  api.conversations.groups.maxMembers = 100;
  const olivia = api.members.list.find((m) => m.userId === OLIVIA);
  if (olivia) olivia.status = 'REMOVED'; // GRP-04: removed from the organization meanwhile
  await dialog.getByRole('button', { name: t('groups.create') }).click();
  await expect(dialog.getByText(t('fields.people.NOT_ACTIVE_MEMBERS'))).toBeVisible();
  await expectNoA11yViolations(page);
  const chips = dialog.getByRole('list', { name: t('groups.picker.selected') });
  await expect(
    chips.getByRole('listitem').filter({ hasText: t('groups.personNotActive') }),
  ).toContainText('Olivia');
  const [full, refused] = api.conversations.groups.requests;
  expect(refused?.key).toBe(full?.key); // the same body: the same key (TRD 7.3)
});

test('TRD 8.8: the people picker works with the keyboard; Esc closes its list before the dialog', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  for (let i = 10; i < 26; i++)
    addMember(api, `00000000-0000-4000-8000-1000000000${i}`, `person${i}`, null);
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page.getByRole('button', { name: t('groups.new') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.createTitle') });
  const box = dialog.getByRole('combobox', { name: t('groups.people') });
  await box.focus();
  await page.keyboard.press('ArrowDown');
  await expect(box).toHaveAttribute('aria-expanded', 'true');
  await expect(dialog.getByRole('option').first()).toBeVisible(); // the member page has loaded
  await expectNoA11yViolations(page); // the open list too
  for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowDown');
  const active = dialog.locator('[role="option"][data-active]');
  await expect(active).toBeInViewport({ ratio: 0.95 });
  await expect(box).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('option', { selected: true })).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await expect(dialog).toBeVisible(); // the first Esc belonged to the list
  await page.keyboard.press('Backspace');
  await expect(dialog.getByRole('list', { name: t('groups.picker.selected') })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('GRP-15: the details list the members and mark the group creator', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const dialog = await openDetails(page, t, 3);
  const rows = dialog.getByRole('listitem');
  await expect(rows).toHaveCount(3);
  await expect(rows.filter({ hasText: 'Sara' })).toContainText(t('groups.creator'));
  await expect(rows.filter({ hasText: '@mehmet' })).toContainText(t('groups.you'));
  await expect(rows.filter({ hasText: 'احمد' }).locator('span:dir(rtl)')).toHaveCount(1);
  await expect(dialog.getByRole('button', { name: /^Remove / })).toHaveCount(0); // GRP-07: not the creator
  await expect(dialog.getByRole('button', { name: t('groups.rename') })).toHaveCount(0);
  await expectNoA11yViolations(page);
});

test('GRP-05, GRP-06: every add shows the history warning first; the change appears at once', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  addNasrin(api);
  addMember(api, LEA, 'lea', 'Lea');
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const adds = () => api.conversations.groups.requests.filter((r) => r.method === 'POST');
  for (const round of [1, 2]) {
    const details = await openDetails(page, t, round === 1 ? 3 : 4);
    await details.getByRole('button', { name: t('groups.add') }).click();
    const dialog = page.getByRole('dialog', {
      name: t('groups.addTitle', { name: 'Release team' }),
    });
    await dialog.getByRole('combobox', { name: t('groups.people') }).click();
    await expect(dialog.getByRole('option', { name: /^Sara/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await choose(dialog, t, round === 1 ? /^نسرین/ : /^Lea/);
    await dialog.getByRole('button', { name: t('groups.next') }).click();
    const warning = dialog.getByRole('region', { name: t('groups.warningTitle') });
    await expect(warning).toBeVisible();
    expect(adds()).toHaveLength(round - 1); // GRP-06: nothing was sent before the warning
    if (round === 1) {
      await expectNoA11yViolations(page);
      await dialog.getByRole('button', { name: t('groups.back') }).click();
      await dialog.getByRole('button', { name: t('common.cancel') }).click();
      await expect(details).toBeVisible();
      expect(adds()).toHaveLength(0);
      await details.getByRole('button', { name: t('groups.add') }).click();
      await choose(dialog, t, /^نسرین/);
      await dialog.getByRole('button', { name: t('groups.next') }).click();
      await expect(warning).toBeVisible();
      expect(adds()).toHaveLength(0);
    }
    await dialog.getByRole('button', { name: t('groups.addConfirm') }).click();
    await expect(dialog).toBeHidden();
    expect(adds()).toHaveLength(round);
    await details.getByRole('button', { name: t('groups.close') }).click();
  }
  await expect(page.getByText(t('groups.added_one', { count: 1 })).first()).toBeVisible();
  await expect(page.getByTestId('timeline')).toContainText('You added نسرین.');
  const [first, second] = adds();
  expect(second?.key).not.toBe(first?.key); // a new action, a new key
});

test('GRP-05: people who joined meanwhile are listed as already in the group', async ({
  page,
  context,
  expectNoA11yViolations,
  t,
}) => {
  const api = new FakeApi();
  addNasrin(api);
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const details = await openDetails(page, t, 3);
  await details.getByRole('button', { name: t('groups.add') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.addTitle', { name: 'Release team' }) });
  await choose(dialog, t, /^نسرین/);
  await dialog.getByRole('button', { name: t('groups.next') }).click();
  api.conversations.groups.othersAdd(api.conversations.find(GROUP_RELEASE), SARA, [NASRIN]); // Sara was faster
  await dialog.getByRole('button', { name: t('groups.addConfirm') }).click();
  await expect(dialog.getByText(/Already in the group:/)).toHaveText(
    t('groups.alreadyList').replace('.', '') + 'نسرین.',
  );
  await expect(dialog.getByText(t('groups.addedNone'))).toBeVisible();
  await expectNoA11yViolations(page);
});

test('GRP-11: only the group creator can add back a person the creator removed', async ({
  page,
  context,
  expectNoA11yViolations,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 403/);
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const details = await openDetails(page, t, 3);
  await details.getByRole('button', { name: t('groups.add') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.addTitle', { name: 'Release team' }) });
  await choose(dialog, t, /^Olivia/);
  await dialog.getByRole('button', { name: t('groups.next') }).click();
  await dialog.getByRole('button', { name: t('groups.addConfirm') }).click();
  await expect(dialog.getByText(t('fields.people.REMOVED_BY_CREATOR'))).toBeVisible();
  await expect(
    dialog.getByRole('list', { name: t('groups.picker.selected') }).getByRole('listitem'),
  ).toContainText(t('groups.personRemovedByCreator'));
  await expectNoA11yViolations(page);
});

test('GRP-07: the creator removes a person after a confirmation', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  makeMeCreator(api);
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const details = await openDetails(page, t, 3);
  await expect(details.getByRole('button', { name: /^Remove / })).toHaveCount(2); // never my own row
  await details.getByRole('button', { name: t('groups.removeOf', { name: 'احمد' }) }).click();
  const confirm = page.getByRole('dialog', { name: t('groups.removeTitle', { name: 'احمد' }) });
  await expect(confirm.getByRole('button', { name: t('common.cancel') })).toBeFocused();
  await expectNoA11yViolations(page);
  await confirm.getByRole('button', { name: t('groups.remove') }).click();
  await expect(page.getByText(t('groups.removed', { name: 'احمد' }))).toBeVisible();
  const reopened = page.getByRole('dialog', { name: 'Release team' });
  await expect(reopened.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByTestId('timeline')).toContainText('You removed احمد from the group.');
  expect(api.conversations.groups.requests.map((r) => `${r.method} ${r.path}`)).toEqual([
    `DELETE /v1/workspaces/${ACME.workspaceId}/conversations/${GROUP_RELEASE}/members/00000000-0000-4000-8000-100000000002`,
  ]);
});

test('GRP-09, GRP-10: the creator reads the hand-over note, leaves, and the group closes here once', async ({
  page,
  context,
  expectNoA11yViolations,
  t,
}) => {
  const api = new FakeApi();
  makeMeCreator(api);
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const details = await openDetails(page, t, 3);
  await details.getByRole('button', { name: t('groups.leave') }).click();
  const confirm = page.getByRole('dialog', {
    name: t('groups.leaveTitle', { name: 'Release team' }),
  });
  await expect(confirm).toContainText(t('groups.leaveCreator'));
  await expectNoA11yViolations(page);
  await confirm.getByRole('button', { name: t('groups.leave') }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${ACME.workspaceId}$`));
  const notice = page.getByText(t('conversations.leftGroup', { name: 'Release team' }));
  await expect(notice).toHaveCount(1);
  await expect(
    page.getByRole('navigation').getByRole('link', { name: /Release team/ }),
  ).toHaveCount(0);
  // The server's echo of my own leave changes nothing here (Q18).
  const seq = api.conversations.find(GROUP_RELEASE).messages.at(-1)?.seq ?? 0;
  api.realtime.send(conversationLeft(ACME.workspaceId, GROUP_RELEASE, 'left', seq)); // rtl-check-ignore: a contract value
  await expect(notice).toHaveCount(1);
  const roles = api.conversations.find(GROUP_RELEASE).group?.filter((m) => m.role === 'CREATOR');
  // GRP-10: everyone joined at seq 1, so the smallest user ID wins the tie (backend TRD 8.7): Ahmed.
  expect(roles?.map((m) => m.userId)).toEqual([AHMED]);
});

test('GRP-19: the creator renames the group', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  makeMeCreator(api);
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', `/c/${GROUP_RELEASE}`);
  const details = await openDetails(page, t, 3);
  await details.getByRole('button', { name: t('groups.rename') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.renameTitle') });
  const field = dialog.getByRole('textbox', { name: t('groups.name') });
  await expect(field).toHaveValue('Release team');
  await field.fill('تیم انتشار');
  await expectNoA11yViolations(page);
  await dialog.getByRole('button', { name: t('groups.save') }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('تیم انتشار');
  await expect(page.getByTestId('timeline')).toContainText(
    'You changed the group name to تیم انتشار.',
  );
  await expect(
    page.getByRole('navigation').getByRole('link', { name: /تیم انتشار/ }),
  ).toBeVisible();
  await expectNoA11yViolations(page);
});
