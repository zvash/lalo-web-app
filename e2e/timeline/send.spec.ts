import { test, expect } from '../support/fixtures';
import { FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openConversation } from '../support/auth-flow';
import { DM_SARA } from '../support/chat-data';
test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
import { Hold } from '../support/fake-conversations'; // e2e/timeline/send.spec.ts — the deliverable test
test('CHT-07: the first attempt is lost, the retry sends the same clientMessageId and shows one row', async ({
  allowConsoleErrors,
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/ERR_CONNECTION_RESET/);
  const api = new FakeApi();
  api.conversations.loseSendResponses = 1; // stored by the server, response lost: the worst case
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await page.getByRole('textbox', { name: t('composer.label', { name: 'Sara' }) }).click();
  await page.keyboard.type('Release at noon ✅');
  await page.keyboard.press('Enter');
  const sent = page
    .getByTestId('timeline')
    .locator('.message-body p', { hasText: 'Release at noon ✅' });
  await expect.poll(() => api.conversations.sends.length).toBe(2);
  const [first, second] = api.conversations.sends;
  expect(second?.clientMessageId).toBe(first?.clientMessageId);
  await expect(page.getByText(t('timeline.sending'))).toHaveCount(0);
  await expect(page.getByText(t('timeline.retrying'))).toHaveCount(0);
  await expect(sent).toHaveCount(1);
  await expectNoA11yViolations(page);
});

test('CHT-07: a manual Retry after five failed attempts sends the same clientMessageId', async ({
  allowConsoleErrors,
  page,
  context,
  t,
}) => {
  await page.clock.install(); // before goto (E10)
  allowConsoleErrors(/ERR_CONNECTION_RESET/);
  const api = new FakeApi();
  api.conversations.abortSends = 5;
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await page.getByRole('textbox', { name: t('composer.label', { name: 'Sara' }) }).click();
  await page.keyboard.type('Report is ready');
  await page.keyboard.press('Enter');
  for (let attempt = 1; attempt <= 4; attempt++) {
    await expect.poll(() => api.conversations.sends.length).toBe(attempt);
    await page.clock.runFor(2500 * 2 ** (attempt - 1));
  } // 1 + 2 + 4 + 8 s plus jitter
  await expect.poll(() => api.conversations.sends.length).toBe(5);
  await expect(page.getByText(t('timeline.notSent'))).toBeVisible();
  await page.getByRole('button', { name: t('timeline.retry') }).click();
  await expect.poll(() => api.conversations.sends.length).toBe(6);
  expect(new Set(api.conversations.sends.map((s) => s.clientMessageId)).size).toBe(1);
  await expect(page.getByText(t('timeline.notSent'))).toHaveCount(0);
  await expect(
    page.getByTestId('timeline').locator('.message-body p', { hasText: 'Report is ready' }),
  ).toHaveCount(1);
});

import { DM_INES, DM_AHMED, SARA } from '../support/chat-data';
import type { Page } from '@playwright/test';
async function send(page: Page, text: string) {
  await page.getByRole('textbox').click();
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}

test('CHT-07: three quick sends reach the server in the order written', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const hold = new Hold();
  api.conversations.holdNextSend = hold;
  for (const text of ['one', 'two', 'three']) await send(page, text);
  await expect(page.getByText(t('timeline.sending'))).toHaveCount(3);
  expect(api.conversations.sends).toHaveLength(1);
  hold.release();
  await expect
    .poll(() => api.conversations.sends.map((s) => s.text))
    .toEqual(['one', 'two', 'three']);
});
test('TRD 7.7: nothing is sent while offline until online again', async ({ page, context, t }) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  await context.setOffline(true);
  await expect(page.getByText(t('composer.offline'))).toBeVisible();
  await send(page, 'offline test');
  await expect(page.getByText(t('timeline.sending'))).toBeVisible();
  expect(api.conversations.sends).toHaveLength(0);
  await context.setOffline(false);
  await expect.poll(() => api.conversations.sends.length).toBe(1);
  await expect(page.getByText(t('timeline.sending'))).toHaveCount(0);
});
test('CHT-12: a DM with a person who left disables the composer', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_INES);
  await expect(page.locator('h1')).toContainText(t('people.removedMember'));
  await expect(page.getByRole('textbox')).toHaveAttribute('contenteditable', 'false');
  await expect(page.getByText(t('errors.PARTICIPANT_NOT_ACTIVE'))).toBeVisible();
  await expectNoA11yViolations(page);
});
test('CHT-12: PARTICIPANT_NOT_ACTIVE on a send disables retry', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  allowConsoleErrors(/status of 409/);
  const peer = api.members.list.find((p) => p.userId === SARA);
  if (peer) peer.status = 'LEFT';
  await send(page, 'test send');
  await expect(page.getByText(t('timeline.notSent'), { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: t('timeline.retry') })).toHaveCount(0);
  await expect(page.getByRole('textbox')).toHaveAttribute('contenteditable', 'false');
});
test('TRD 7.7: closing the page with an unsent message asks first', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const hold = new Hold();
  api.conversations.holdNextSend = hold;
  await send(page, 'unsent');
  await expect(page.getByText(t('timeline.sending'))).toBeVisible();
  const prompt = page.waitForEvent('dialog');
  await page.close({ runBeforeUnload: true });
  const dialog = await prompt;
  expect(dialog.type()).toBe('beforeunload');
  await dialog.dismiss();
  hold.release();
});
test('FQA-08: a message from the send response and from a history refetch shows once', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  await api.install(context);
  await openConversation(page, api, t, DM_SARA);
  const hold = new Hold();
  api.conversations.holdNextSend = hold;
  await send(page, 'unique message');
  await expect.poll(() => api.conversations.sends.length).toBe(1);
  for (const id of [DM_AHMED, DM_SARA]) {
    await page.locator(`a[href$="${id}"]`).click();
    await expect(page).toHaveURL(new RegExp(id + '$'));
    await expect(page.getByTestId('timeline')).toBeVisible();
  }
  await expect(page.getByText(t('timeline.sending'))).toHaveCount(0);
  hold.release();
  await expect(page.getByTestId('timeline').getByText('unique message')).toHaveCount(1);
});
import { openAcmeAs } from '../support/auth-flow';
import { ACME } from '../support/fake-api';
test('TRD 7.9: CONVERSATION_NOT_FOUND leaves the page with a notice', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 404/);
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/c/0193a2c4-0000-7000-8000-00000000c099');
  await expect(page).toHaveURL(new RegExp(ACME.id + '$'));
  await expect(page.getByText(t('errors.CONVERSATION_NOT_FOUND')).first()).toBeVisible();
});
