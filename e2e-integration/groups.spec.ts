import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Page } from '@playwright/test';
import { test, expect } from '../e2e/support/fixtures';
import { workspaceIdBySlug, tokenFor } from './support/backend';
import { signInOnKeycloak } from './support/keycloak';

/** A conversation page or a history page from the real API, read without casts (FQ-03: fields are optional). */
function items(body: unknown): Record<string, unknown>[] {
  if (!body || typeof body !== 'object' || !('items' in body) || !Array.isArray(body.items))
    throw new Error('Invalid page');
  return body.items.filter(
    (item: unknown): item is Record<string, unknown> => item !== null && typeof item === 'object',
  );
}
async function getAs(request: APIRequestContext, email: string, path: string) {
  const response = await request.get(`http://127.0.0.1:8080${path}`, {
    headers: { Authorization: `Bearer ${await tokenFor(request, email)}` },
  });
  expect(response.ok()).toBe(true);
  return items(await response.json());
}

/**
 * PRD flows F4 and F5 with Sara, Mehmet and Ines in three browser contexts: real Keycloak, backend milestones 14 and 15,
 * BC-02. Each run creates its own group, "Release team <id>", so the seeded "Release team" keeps its roster (backend
 * TRD 14.8). The run leaves that group behind with Mehmet (now its creator) and Ahmed. Sara may create 20 groups an hour
 * (group-create, backend TRD 9.6).
 */
test('GRP-01 (integration): PRD flows F4 and F5 with Sara, Mehmet and Ines in three browsers', async ({
  browser,
  request,
  t,
  guardPage,
  expectNoA11yViolations,
}) => {
  test.setTimeout(180_000);
  const workspaceId = await workspaceIdBySlug(request, 'sara@acme.test', 'acme-design');
  const name = `Release team ${randomUUID().slice(0, 6)}`;
  const open = async (email: string) => {
    const page = await (await browser.newContext()).newPage();
    await guardPage(page);
    await signInOnKeycloak(page, t, email); // lands on Acme Design: one page load, one socket
    await expect(page).toHaveURL(new RegExp(`/w/${workspaceId}$`));
    return page;
  };
  const sara = await open('sara@acme.test');
  const mehmet = await open('mehmet@acme.test');
  const ines = await open('ines@acme.test');
  const groupLink = (page: Page) =>
    page.getByRole('navigation').getByRole('link', { name: new RegExp(name) });
  const timeline = (page: Page) => page.getByTestId('timeline');
  const details = async (page: Page, count: number) => {
    await page.getByRole('button', { name: t('groups.details_other', { count }) }).click();
    return page.getByRole('dialog', { name });
  };

  // F4 1–3: Sara creates the group with Mehmet and Ines; it appears on their screens without a reload (GRP-13).
  await sara.getByRole('button', { name: t('groups.new') }).click();
  const create = sara.getByRole('dialog', { name: t('groups.createTitle') });
  await create.getByRole('textbox', { name: t('groups.name') }).fill(name);
  for (const person of [/^@mehmet/, /^@ines/]) {
    await create.getByRole('combobox', { name: t('groups.people') }).click();
    await create.getByRole('option', { name: person }).click();
  }
  await create.getByRole('button', { name: t('groups.create') }).click();
  await expect(timeline(sara)).toContainText(t('system.groupCreated', { actor: t('people.you') }));
  await expect(groupLink(mehmet)).toBeVisible({ timeout: 5_000 });
  await expect(groupLink(ines)).toBeVisible({ timeout: 5_000 });
  await groupLink(mehmet).click();
  await groupLink(ines).click();
  await expect(timeline(mehmet)).toContainText(t('system.groupCreated', { actor: 'Sara' }));

  // F4 4: Sara writes; Mehmet and Ines see it live.
  const kickoff = `Kick-off at 10:00 (${randomUUID().slice(0, 4)})`;
  await sara.getByRole('textbox', { name: t('composer.label', { name }) }).click();
  await sara.keyboard.type(kickoff);
  await sara.keyboard.press('Enter');
  await expect(timeline(mehmet).getByText(kickoff, { exact: true })).toHaveCount(1);
  await expect(timeline(ines).getByText(kickoff, { exact: true })).toHaveCount(1);

  // F4 5–6: Mehmet (not the creator) adds Ahmed after the history warning (GRP-05, GRP-06).
  // The fixture strips the empty PeopleList component tag from this template.
  const added = (actor: string) => t('system.membersAdded', { actor }).replace('.', 'احمد.');
  const mehmetDetails = await details(mehmet, 3);
  await mehmetDetails.getByRole('button', { name: t('groups.add') }).click();
  const add = mehmet.getByRole('dialog', { name: t('groups.addTitle', { name }) });
  await add.getByRole('combobox', { name: t('groups.people') }).click();
  await add.getByRole('option', { name: /^احمد/ }).click();
  await add.getByRole('button', { name: t('groups.next') }).click();
  await expect(add.getByRole('region', { name: t('groups.warningTitle') })).toContainText('احمد');
  await add.getByRole('button', { name: t('groups.addConfirm') }).click();
  await expect(timeline(mehmet)).toContainText(added(t('people.you')));
  await expect(timeline(sara)).toContainText(added('@mehmet'));
  await expect(timeline(ines)).toContainText(added('@mehmet'));
  await mehmet.keyboard.press('Escape'); // close the details

  // F4 7 (Ahmed over REST): he reads the whole history; only his join message is unread.
  const ahmedGroups = await getAs(
    request,
    'ahmed@acme.test',
    `/v1/workspaces/${workspaceId}/conversations?kind=GROUP&limit=100`,
  );
  const group = ahmedGroups.find((c) => c.name === name);
  expect(group?.unreadCount).toBe(1);
  const groupId = String(group?.id);
  const history = await getAs(
    request,
    'ahmed@acme.test',
    `/v1/workspaces/${workspaceId}/conversations/${groupId}/messages`,
  );
  expect(history.some((m) => m.text === kickoff)).toBe(true);

  // F5 1–2: Sara removes Ines; the group leaves Ines's screen within 10 s (GRP-07, GRP-08).
  const saraDetails = await details(sara, 4);
  await saraDetails.getByRole('button', { name: t('groups.removeOf', { name: '@ines' }) }).click();
  await sara
    .getByRole('dialog', { name: t('groups.removeTitle', { name: '@ines' }) })
    .getByRole('button', { name: t('groups.remove') })
    .click();
  await expect(ines).toHaveURL(new RegExp(`/w/${workspaceId}$`), { timeout: 10_000 });
  await expect(ines.getByText(t('conversations.removedFromGroup', { name }))).toBeVisible();
  await expect(groupLink(ines)).toHaveCount(0);
  await expect(timeline(mehmet)).toContainText(
    t('system.memberRemoved', { actor: 'Sara', person: '@ines' }),
  );

  // F5 3: Mehmet cannot add Ines back (GRP-11).
  const again = await details(mehmet, 3);
  await again.getByRole('button', { name: t('groups.add') }).click();
  await add.getByRole('combobox', { name: t('groups.people') }).click();
  await add.getByRole('option', { name: /^@ines/ }).click();
  await add.getByRole('button', { name: t('groups.next') }).click();
  await add.getByRole('button', { name: t('groups.addConfirm') }).click();
  await expect(add.getByText(t('fields.people.REMOVED_BY_CREATOR'))).toBeVisible();
  await mehmet.keyboard.press('Escape'); // the add dialog
  await mehmet.keyboard.press('Escape'); // the details

  // F5 4–5: Sara leaves; Mehmet has been in the group the longest and becomes its creator (GRP-09, GRP-10).
  await saraDetails.getByRole('button', { name: t('groups.leave') }).click(); // the details are open again
  const leave = sara.getByRole('dialog', { name: t('groups.leaveTitle', { name }) });
  await expect(leave).toContainText(t('groups.leaveCreator'));
  await leave.getByRole('button', { name: t('groups.leave') }).click();
  await expect(sara).toHaveURL(new RegExp(`/w/${workspaceId}$`));
  await expect(sara.getByText(t('conversations.leftGroup', { name }))).toBeVisible();
  await expect(timeline(mehmet)).toContainText(t('system.memberLeft', { person: 'Sara' }));
  await expect(timeline(mehmet)).toContainText(t('system.creatorChangedYou'));
  await expect(
    mehmet.getByRole('button', { name: t('groups.details_other', { count: 2 }) }),
  ).toBeVisible();
  await expectNoA11yViolations(mehmet);
});
