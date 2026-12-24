import { test, expect } from '../support/fixtures';
import { FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openAcmeAs } from '../support/auth-flow';
import { Hold } from '../support/fake-conversations';
import { addMember, LEA, NASRIN } from '../support/groups';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

/** Maria (nickname), maria.k (username) and Nasrin (right to left). */
function withPeople(): FakeApi {
  const api = new FakeApi();
  addMember(api, LEA, 'lea.b', 'Maria');
  addMember(api, NASRIN, 'nasrin', 'نسرین');
  addMember(api, '00000000-0000-4000-8000-100000000008', 'maria.k', null);
  return api;
}

test('SRC-01: typing "mar" finds the nickname Maria and the username maria.k after the debounce; earlier requests are cancelled', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = withPeople();
  await api.install(context);
  // Before the page loads: the fake clearTimeout cannot stop a timer that the real setTimeout started.
  await page.clock.install();
  await openAcmeAs(page, api, t, 'MEMBER');
  const failed: string[] = [];
  page.on('requestfailed', (request) => {
    if (request.url().includes('/search/members'))
      failed.push(
        `${new URL(request.url()).searchParams.get('q') ?? ''}: ${request.failure()?.errorText ?? ''}`,
      );
  });
  const box = page.getByRole('combobox', { name: t('members.find.label') });
  const sent = () => api.search.requests.map((r) => r.params.get('q'));

  // Three quick keys: one request.
  await box.pressSequentially('mar');
  expect(sent()).toEqual([]);
  const hold = new Hold();
  api.search.hold = hold;
  await page.clock.runFor(250);
  await expect.poll(sent).toEqual(['mar']);

  // The person types on while the answer is still on its way: the browser aborts the first request.
  await box.pressSequentially('i');
  await page.clock.runFor(250);
  await expect.poll(sent).toEqual(['mar', 'mari']);
  await expect.poll(() => failed).toEqual(['mar: net::ERR_ABORTED']);
  hold.release();
  const options = page
    .getByRole('listbox', { name: t('members.find.results') })
    .getByRole('option');
  await expect(options).toHaveText([/Maria@lea\.b$/, /@maria\.k$/]);
  await expect(page.getByRole('navigation').getByRole('status')).toHaveText(
    t('members.find.found_other', { count: 2 }),
  );
  await expect(page.getByRole('navigation')).not.toContainText('acme.test'); // ORG-07: a Member sees no email
  await expectNoA11yViolations(page);
  expect(failed).toHaveLength(1);
});

test('SRC-01: ↓ and Enter open the direct message; Persian names read right to left', async ({
  page,
  context,
  t,
}) => {
  const api = withPeople();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  const box = page.getByRole('combobox', { name: t('members.find.label') });
  await box.fill('نس');
  const option = page.getByRole('option', { name: /نسرین/ });
  await expect(option.locator('span:dir(rtl)')).toHaveText('نسرین');
  await expect(option.locator('span:dir(ltr)').filter({ hasText: '@nasrin' }).last()).toBeVisible();
  await box.press('ArrowDown');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('نسرین');
  await expect(box).toHaveValue('');
});

test('ORG-07: an Owner finds a person by email and sees the address; Esc closes, then clears', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'OWNER');
  const box = page.getByRole('combobox', { name: t('members.find.label') });
  await box.fill('ahm');
  const option = page.getByRole('option', { name: /احمد/ });
  await expect(option).toContainText('ahmed@acme.test');
  await expectNoA11yViolations(page);
  await box.press('Escape');
  await expect(option).toBeHidden();
  await expect(box).toHaveValue('ahm');
  await box.press('Escape');
  await expect(box).toHaveValue('');
  await box.fill('zz');
  await expect(page.getByRole('navigation').getByRole('status')).toHaveText(t('members.find.none'));
  await expectNoA11yViolations(page);
});

test('SRC-01: the group picker finds people beyond the first member page', async ({
  page,
  context,
  t,
}) => {
  const api = withPeople();
  api.members.pageSize = 2; // Olivia and Ahmed
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER');
  await page.getByRole('button', { name: t('groups.new') }).click();
  const dialog = page.getByRole('dialog', { name: t('groups.createTitle') });
  await dialog.getByRole('combobox', { name: t('groups.people') }).fill('maria');
  await dialog.getByRole('option', { name: /^Maria/ }).click();
  await expect(
    dialog.getByRole('list', { name: t('groups.picker.selected') }).getByText('Maria'),
  ).toBeVisible();
});
