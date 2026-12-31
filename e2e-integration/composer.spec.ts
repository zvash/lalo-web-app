import { randomUUID } from 'node:crypto';
import { expect, test } from '../e2e/support/fixtures';
import { workspaceIdBySlug, tokenFor } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';

/**
 * CHT-04 and CHT-14 against the local stack: the real backend stores the Markdown exactly as the composer writes it, and
 * an edit with ↑ changes it. Each run adds one message to the seeded Mehmet–Ines DM.
 */
test('CHT-04 (integration): a formatted Persian message is stored as Markdown and edited with ↑', async ({
  page,
  request,
  t,
  expectNoA11yViolations,
}) => {
  const workspaceId = await workspaceIdBySlug(request, 'mehmet@acme.test', 'acme-design');
  await signInOnKeycloak(page, t, 'mehmet@acme.test');
  await page.goto(`/w/${workspaceId}/members`);
  await page.getByRole('button', { name: t('members.messageTo', { name: '@ines' }) }).click();
  await expect(page).toHaveURL(/\/c\/[0-9a-f-]{36}$/);
  const conversationId = page.url().slice(-36);

  const id = randomUUID().slice(0, 8);
  await page.getByRole('textbox', { name: t('composer.label', { name: '@ines' }) }).click();
  await page.keyboard.type(`**فوری** ${id}: \`release_plan.md\``);
  const created = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith('/messages') && r.status() === 201,
  );
  await page.keyboard.press('Enter');
  const sent: unknown = await (await created).json();
  if (!sent || typeof sent !== 'object' || !('id' in sent) || typeof sent.id !== 'string')
    throw new Error('Missing created message ID');
  const messagePath = `/v1/workspaces/${workspaceId}/conversations/${conversationId}/messages/${sent.id}`;

  const checkNewest = async (text: string, version: number) => {
    const response = await request.get(
      `http://127.0.0.1:8080/v1/workspaces/${workspaceId}/conversations/${conversationId}/messages?limit=1`,
      { headers: { Authorization: `Bearer ${await tokenFor(request, 'mehmet@acme.test')}` } },
    );
    expect(response.ok()).toBe(true);
    const result: unknown = await response.json();
    if (
      !result ||
      typeof result !== 'object' ||
      !('items' in result) ||
      !Array.isArray(result.items)
    )
      throw new Error('Missing message page');
    expect(result.items.length).toBe(1);
    const item: unknown = result.items[0];
    if (
      !item ||
      typeof item !== 'object' ||
      !('id' in item) ||
      !('text' in item) ||
      !('version' in item) ||
      typeof item.version !== 'number'
    )
      throw new Error('Missing stored message fields');
    expect(item.id === sent.id).toBe(true);
    expect(item.text === text).toBe(true);
    expect(item.version).toBe(version);
  };
  const markdown = `**فوری** ${id}: \`release_plan.md\``;
  await checkNewest(markdown, 1);

  await expect(page.getByText(t('timeline.sending'))).toHaveCount(0); // ↑ waits for the confirmed message
  await page.keyboard.press('ArrowUp');
  const editor = page.getByRole('textbox', { name: t('composer.editLabel') });
  await expect(editor).toBeFocused();
  const edited = page.waitForResponse(
    (r) => r.request().method() === 'PATCH' && new URL(r.url()).pathname === messagePath && r.ok(),
  );
  await page.keyboard.type(' ✓');
  await page.keyboard.press('Enter');
  await edited;
  await checkNewest(`${markdown} ✓`, 2);
  const row = page.getByTestId('timeline').locator('li[data-key]').last();
  await expect(row.locator('strong')).toHaveText('فوری');
  await expect(row).toContainText(t('timeline.edited'));
  await expectNoA11yViolations(page);
});
