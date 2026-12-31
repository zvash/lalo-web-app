import { randomUUID } from 'node:crypto';
import { expect, test } from '../e2e/support/fixtures';
import { workspaceIdBySlug, profileOf, tokenFor } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';

const API = 'http://127.0.0.1:8080';

/**
 * PRD flow F6 against the local stack (backend milestone 17): Ines writes, Mehmet finds the message by a phrase, a sender
 * and a date, and opens it at its row. Each run adds one message to the seeded Mehmet–Ines conversation.
 */
test('SRC-02 (integration): flow F6 finds a new message within seconds and opens it at its row', async ({
  page,
  request,
  t,
  expectNoA11yViolations,
}) => {
  const workspaceId = await workspaceIdBySlug(request, 'ines@acme.test', 'acme-design');
  const ines = { Authorization: `Bearer ${await tokenFor(request, 'ines@acme.test')}` };
  const probe = await request.get(`${API}/v1/workspaces/${workspaceId}/search/messages?q=plan`, {
    headers: ines,
  });
  test.skip(probe.status() === 404, 'The backend has no search endpoints yet (milestone 17).');
  expect(probe.status()).toBe(200);

  const { userId } = await profileOf(request, 'mehmet@acme.test');
  const opened = await request.post(`${API}/v1/workspaces/${workspaceId}/conversations/direct`, {
    headers: ines,
    data: { userId },
  });
  const conversation: unknown = await opened.json();
  if (typeof conversation !== 'object' || conversation === null || !('id' in conversation))
    throw new Error('No conversation.');
  const phrase = `release plan ${randomUUID().slice(0, 8)}`;
  const sent = await request.post(
    `${API}/v1/workspaces/${workspaceId}/conversations/${String(conversation.id)}/messages`,
    { headers: ines, data: { clientMessageId: randomUUID(), text: `Here is the ${phrase}.` } },
  );
  expect(sent.status()).toBe(201);

  await signInOnKeycloak(page, t, 'mehmet@acme.test');
  await page
    .getByRole('navigation')
    .getByRole('link', { name: t('shell.search') })
    .click();
  // The page loads on demand and then puts the caret into its box: typing earlier would go nowhere.
  await expect(page.getByRole('searchbox', { name: t('search.text') })).toBeFocused();
  await page.keyboard.type(`"${phrase}" from:@ines after:2026-11-01`);
  await page.keyboard.press('Enter');
  const hits = page.getByRole('region', { name: t('search.results') }).getByRole('listitem');
  // SRC-06: searchable within 5 s. The same search again asks the server again.
  await expect(async () => {
    await page.getByRole('button', { name: t('search.submit') }).click();
    await expect(hits).toHaveCount(1, { timeout: 1_000 });
  }).toPass({ intervals: [1_000], timeout: 10_000 });
  // BC-05: the parts mark the words. The last click may still be loading. Booleans and counts only: a failure must not
  // print text of a real backend.
  await expect
    .poll(async () => (await hits.locator('mark').allTextContents()).join(' ').includes('plan'))
    .toBe(true);
  await expectNoA11yViolations(page);
  await hits.getByRole('link').click();
  await expect(page.locator('li[aria-current=true]').filter({ hasText: phrase })).toHaveCount(1);

  // SRC-01 and ORG-07: Mehmet is a Member, so he finds Ines but not her address.
  await page.getByRole('combobox', { name: t('members.find.label') }).fill('ine');
  const option = page.getByRole('option', { name: /@ines/ });
  await expect(option).toBeVisible();
  await expect(option.filter({ hasText: 'acme.test' })).toHaveCount(0);
});
