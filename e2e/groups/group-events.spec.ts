import { test, expect } from '../support/fixtures';
import { ACME, FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { openFromSidebar, signInLive } from '../support/realtime-flow';
import { AHMED, GROUP_RELEASE, INES, SARA } from '../support/chat-data';
import type { FakeConversation } from '../support/chat-data';
import { ME_ID } from '../support/people';
import { addNasrin, NASRIN } from '../support/groups';
import {
  conversationJoined,
  conversationLeft,
  conversationUpdated,
  messageCreated,
} from '../support/frames';
import { cachedKeys, enableTestHooks } from '../support/test-hooks';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});
const RELEASE = /Release team/;

test('GRP-08: conversation.left closes the open group, removes it from the sidebar and says why', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await enableTestHooks(context);
  const api = new FakeApi();
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, RELEASE);
  const group = api.conversations.find(GROUP_RELEASE);
  const [removal] = api.conversations.groups.depart(group, ME_ID, 'REMOVED_BY_CREATOR', SARA);
  api.realtime.send(
    conversationLeft(ACME.workspaceId, GROUP_RELEASE, 'removed', removal?.seq ?? 0),
  );
  await expect(page).toHaveURL(new RegExp(`/w/${ACME.workspaceId}$`));
  await expect(
    page.getByText(t('conversations.removedFromGroup', { name: 'Release team' })),
  ).toBeVisible();
  await expect(page.getByRole('navigation').getByRole('link', { name: RELEASE })).toHaveCount(0);
  // A frame of a change that committed before the removal can still arrive: it is ignored (backend TRD 10.2).
  const late = api.conversations.receive(GROUP_RELEASE, 'too late');
  api.realtime.send(messageCreated(ACME.workspaceId, GROUP_RELEASE, late));
  await expect
    .poll(async () => (await cachedKeys(page)).some((key) => key.includes(GROUP_RELEASE)))
    .toBe(false);
  await expect(page.getByRole('navigation').getByRole('link', { name: RELEASE })).toHaveCount(0);
  await expectNoA11yViolations(page);
});

test('GRP-13: conversation.joined adds the group; the new member reads why they are in it', async ({
  page,
  context,
  expectNoA11yViolations,
  t,
}) => {
  const api = new FakeApi();
  const design: FakeConversation = {
    id: '0193a2c4-0000-7000-8000-00000000c005',
    kind: 'GROUP',
    peerId: null,
    name: 'تیم طراحی',
    createdAt: '2026-12-11T08:00:00Z',
    messages: [],
    myReadSeq: 0,
    group: [
      {
        userId: SARA,
        role: 'CREATOR',
        status: 'ACTIVE',
        endReason: null,
        joinedSeq: 1,
        joinedAt: '2026-12-11T08:00:00Z',
      },
    ],
  };
  api.conversations.list.push(design);
  api.conversations.appendSystem(design, {
    type: 'groupCreated',
    actorId: SARA,
    userIds: [],
    name: null,
  });
  await api.install(context);
  await signInLive(page, api, t);
  const link = page.getByRole('navigation').getByRole('link', { name: /تیم طراحی/ });
  await expect(link).toHaveCount(0);
  const added = api.conversations.groups.othersAdd(design, SARA, [ME_ID]);
  api.realtime.send(
    conversationJoined(ACME.workspaceId, design.id, {
      name: 'تیم طراحی',
      creatorId: SARA,
      memberCount: 2,
      seq: added.seq,
    }),
  );
  await expect(link).toBeVisible();
  await expect(link.locator('span:dir(rtl)')).toHaveCount(1);
  await link.click();
  await expect(page.getByTestId('timeline')).toContainText('Sara added you.');
  await expectNoA11yViolations(page);
});

test('GRP-12: every system type reads as English with each name isolated; Persian names keep the sentence order', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const api = new FakeApi();
  addNasrin(api);
  const group = api.conversations.find(GROUP_RELEASE);
  const add = (
    type: string,
    actorId: string | null,
    userIds: string[],
    name: string | null = null,
  ) => api.conversations.appendSystem(group, { type, actorId, userIds, name });
  add('membersAdded', SARA, [AHMED, NASRIN]);
  add('memberRemoved', SARA, [NASRIN]);
  add('memberLeft', AHMED, [AHMED]);
  add('memberLeftWorkspace', null, [INES]); // Ines left Acme Design: no name any more (TRD 8.11)
  add('creatorChanged', null, [ME_ID]);
  add('groupRenamed', SARA, [], 'تیم انتشار');
  add('groupArchived', SARA, []); // a type this app does not know yet
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, RELEASE);
  const rows = page.getByTestId('timeline').locator('p[data-system]');
  await expect(rows).toHaveCount(9); // the two seeded rows (seq 1, 2) and the seven above
  expect(await rows.allInnerTexts()).toEqual([
    'Sara created the group.',
    'Sara removed Olivia from the group.',
    'Sara added احمد and نسرین.',
    'Sara removed نسرین from the group.',
    'احمد left the group.',
    'A removed member left the group because they are no longer in this organization.',
    'You are now the group creator.',
    'Sara changed the group name to تیم انتشار.',
    'The group changed.',
  ]);
  // Two right-to-left names in one English sentence: each is its own isolate, so they keep their order on screen.
  await expect(rows.first().locator('bdi:dir(ltr)')).toHaveCount(1);
  const added = rows.nth(2);
  await expect(added).toHaveCSS('direction', 'ltr');
  await expect(added.locator('bdi:dir(rtl)')).toHaveCount(2);
  const [first, second] = await added
    .locator('bdi:dir(rtl)')
    .evaluateAll((bdis) => bdis.map((b) => b.getBoundingClientRect().left));
  expect(first).toBeLessThan(second ?? 0); // احمد is left of نسرین, as in the English word order
  await expectNoA11yViolations(page);
});

test('GRP-12: a pushed system message names a new member at once and is announced', async ({
  page,
  context,
  expectNoA11yViolations,
  t,
}) => {
  const api = new FakeApi();
  addNasrin(api);
  await api.install(context);
  await signInLive(page, api, t);
  await openFromSidebar(page, RELEASE);
  const group = api.conversations.find(GROUP_RELEASE);
  const before = api.conversations.historyQueries.length;
  const message = api.conversations.groups.othersAdd(group, SARA, [NASRIN]);
  api.realtime.send(messageCreated(ACME.workspaceId, GROUP_RELEASE, message));
  api.realtime.send(
    conversationUpdated(ACME.workspaceId, GROUP_RELEASE, {
      name: 'Release team',
      creatorId: SARA,
      memberCount: 4,
      seq: message.seq,
    }),
  );
  const timeline = page.getByTestId('timeline');
  await expect(timeline.locator(`li[data-key="${message.id}"]`)).toHaveText('Sara added نسرین.');
  const reads = api.conversations.historyQueries.slice(before);
  expect(reads.filter((q) => q.get('limit') === '1')).toHaveLength(1); // one message, for its names (Q3)
  await expect(
    page.locator('[aria-live="polite"]').filter({ hasText: 'Sara added نسرین.' }),
  ).toHaveCount(1);
  await expect(
    page.getByRole('button', { name: t('groups.details_other', { count: 4 }) }),
  ).toBeVisible();
  await expectNoA11yViolations(page);
});
