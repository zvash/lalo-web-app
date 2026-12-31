import { randomUUID } from 'node:crypto';
import { test, expect } from '../e2e/support/fixtures';
import { profileOf, workspaceIdBySlug } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';
function readItems(body: unknown): object[] {
  if (!body || typeof body !== 'object' || !('items' in body) || !Array.isArray(body.items))
    throw new Error('Invalid conversation page');
  return body.items.filter(
    (item: unknown): item is object => item !== null && typeof item === 'object',
  );
}
// e2e-integration/messages.spec.ts
const CONVERSATION_KEYS = [
  'createdAt',
  'creatorId',
  'id',
  'kind',
  'lastMessage',
  'lastMessageAt',
  'lastReadSeq',
  'lastSeq',
  'memberCount',
  'name',
  'otherUser',
  'otherUserId',
  'unreadCount',
];

test('PRD F3 (integration): Mehmet sends to Ines; Ines sees it after a reload; read state stays private', async ({
  browser,
  request,
  t,
  guardPage,
  expectNoA11yViolations,
}) => {
  const workspaceId = await workspaceIdBySlug(request, 'mehmet@acme.test', 'acme-design');
  const inesId = (await profileOf(request, 'ines@acme.test')).userId;
  const mehmet = await (await browser.newContext()).newPage();
  const ines = await (await browser.newContext()).newPage();
  await guardPage(mehmet);
  await guardPage(ines);
  await signInOnKeycloak(mehmet, t, 'mehmet@acme.test');
  await signInOnKeycloak(ines, t, 'ines@acme.test');

  // 1–2. Mehmet opens the DM from the member list (the seeded DM: 200).
  await mehmet.goto(`/w/${workspaceId}/members`);
  await mehmet.getByRole('button', { name: t('members.messageTo', { name: '@ines' }) }).click();
  await expect(mehmet).toHaveURL(/\/c\/[0-9a-f-]{36}$/);

  // 3–4. He sends a unique message: one row, confirmed.
  const text = `Welcome to the team! ${randomUUID().slice(0, 8)}`;
  await mehmet.getByRole('textbox', { name: t('composer.label', { name: '@ines' }) }).click();
  await mehmet.keyboard.type(text);
  await mehmet.keyboard.press('Enter');
  await expect(mehmet.getByTestId('timeline').getByText(text, { exact: true })).toHaveCount(1);
  await expect(mehmet.getByText(t('timeline.sending'))).toHaveCount(0);

  // 5–6 without push (F5): Ines reloads, sees the unread badge, opens the DM, the app marks it read.
  await ines.goto(`/w/${workspaceId}`);
  await ines.reload();
  const item = ines.getByRole('navigation').getByRole('link', { name: /@mehmet/ });
  await expect(item.locator('.sr-only')).toBeAttached();
  const read = ines.waitForRequest((r) => r.method() === 'PUT' && r.url().endsWith('/read'));
  await item.click();
  await expect(ines.getByTestId('timeline').getByText(text, { exact: true })).toHaveCount(1);
  await read;
  await expect(item.locator('.sr-only')).toHaveCount(0);
  await expectNoA11yViolations(ines);

  // CHT-11: Mehmet's answers carry only his own read position, and his screen shows nothing about Ines reading.
  const listResponse = mehmet.waitForResponse(
    (r) =>
      r.request().method() === 'GET' &&
      new URL(r.url()).pathname === `/v1/workspaces/${workspaceId}/conversations`,
  );
  await mehmet.reload();
  const body: unknown = await (await listResponse).json();
  const dm = readItems(body).find((c) => Reflect.get(c, 'otherUserId') === inesId);
  expect(Object.keys(dm ?? {}).sort()).toEqual([...CONVERSATION_KEYS].sort());
  expect(Reflect.get(dm ?? {}, 'lastReadSeq')).toBe(Reflect.get(dm ?? {}, 'lastSeq')); // his own: he sent the last one
  await expect(mehmet.getByText(/\bseen\b|read by/i)).toHaveCount(0);
});
