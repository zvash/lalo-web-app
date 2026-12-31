import { test, expect } from '../support/fixtures';
import { ACME, FakeApi, GLOBEX } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { expectSignedIn, openAcmeAs } from '../support/auth-flow';
import { DM_AHMED, GROUP_RELEASE, SARA } from '../support/chat-data';
import { conversationLeft, membershipRemoved } from '../support/frames';
import { ME_ID } from '../support/people';
import { cachedKeys, enableTestHooks, hasOrgKeys } from '../support/test-hooks';

test.beforeEach(async ({ context }) => {
  await new FakeKeycloak().install(context);
});

test('SRC-07: conversation.left takes the hits of that group off the screen and out of the cache', async ({
  page,
  context,
  t,
}) => {
  const api = new FakeApi();
  api.conversations.receive(GROUP_RELEASE, 'the secret plan of the group');
  api.conversations.receive(DM_AHMED, 'our own plan');
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=plan');
  const hits = page.getByRole('region', { name: t('search.results') }).getByRole('listitem');
  await expect(hits).toHaveCount(2);
  await expect.poll(() => api.realtime.sockets.length).toBeGreaterThan(0);

  const group = api.conversations.find(GROUP_RELEASE);
  const [removal] = api.conversations.groups.depart(group, ME_ID, 'REMOVED_BY_CREATOR', SARA);
  api.realtime.send(
    conversationLeft(ACME.workspaceId, GROUP_RELEASE, 'removed', removal?.seq ?? 0),
  );
  await expect(hits).toHaveCount(1);
  await expect(page.getByRole('main')).not.toContainText('secret');
  await expect(
    page.getByText(t('conversations.removedFromGroup', { name: 'Release team' })),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/search\?q=plan$/); // the person stays on the search page
});

test('SRC-07: a group lost while the socket was down leaves the results after the reconnect', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 404/); // a row may look for the name of the group before the new answer is here
  const api = new FakeApi();
  api.conversations.receive(GROUP_RELEASE, 'the secret plan of the group');
  api.conversations.receive(DM_AHMED, 'our own plan');
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=plan');
  const hits = page.getByRole('region', { name: t('search.results') }).getByRole('listitem');
  await expect(hits).toHaveCount(2);
  await expect.poll(() => api.realtime.sockets.length).toBeGreaterThan(0);
  const sockets = api.realtime.sockets.length;
  // No conversation.left arrives: only session.ready of the next connection can bring the truth (TRD 7.8.5).
  api.conversations.groups.depart(
    api.conversations.find(GROUP_RELEASE),
    ME_ID,
    'REMOVED_BY_CREATOR',
    SARA,
  );
  await api.realtime.last.close({ code: 1001 });
  await expect.poll(() => api.realtime.sockets.length).toBe(sockets + 1);
  await expect(hits).toHaveCount(1);
  await expect(page.getByRole('main')).not.toContainText('secret');
});

test('SRC-07: losing the group of the “In” filter empties the results, says it once and does not ask again and again', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of 404/);
  const api = new FakeApi();
  api.conversations.receive(GROUP_RELEASE, 'the secret plan of the group');
  await api.install(context);
  const details: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith(`/conversations/${GROUP_RELEASE}`))
      details.push(request.method());
  });
  await openAcmeAs(page, api, t, 'MEMBER', `/search?q=plan&conversationId=${GROUP_RELEASE}`);
  const results = page.getByRole('region', { name: t('search.results') });
  await expect(results.getByRole('listitem')).toHaveCount(1);
  await expect.poll(() => api.realtime.sockets.length).toBeGreaterThan(0);
  const [removal] = api.conversations.groups.depart(
    api.conversations.find(GROUP_RELEASE),
    ME_ID,
    'REMOVED_BY_CREATOR',
    SARA,
  );
  api.realtime.send(
    conversationLeft(ACME.workspaceId, GROUP_RELEASE, 'removed', removal?.seq ?? 0),
  );
  await expect(
    page.getByText(t('conversations.removedFromGroup', { name: 'Release team' })),
  ).toBeVisible();
  await expect(results.getByRole('status')).toHaveText(t('search.empty'));
  await page.getByRole('searchbox').pressSequentially(' for today'); // every key renders the form again
  await page.getByRole('searchbox').press('Enter');
  await expect(page).toHaveURL(/today/);
  await expect(results.getByRole('status')).toHaveText(t('search.empty'));
  await expect(page.getByText(t('errors.CONVERSATION_NOT_FOUND'))).toHaveCount(0);
  expect(details).toEqual([]);
  await expect(page.getByRole('main')).not.toContainText('secret');
  await expectNoA11yViolations(page);
});

test('TRD 7.9: an unknown conversation in the address is asked for once and reported once', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 404/);
  const unknown = '0193a2c4-0000-7000-8000-0000000000aa';
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search');
  const details: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.endsWith(`/conversations/${unknown}`))
      details.push(request.method());
  });
  await page.goto(`/w/${ACME.workspaceId}/search?q=plan&conversationId=${unknown}`);
  await expect(page.getByText(t('errors.CONVERSATION_NOT_FOUND'))).toBeVisible();
  await page.getByRole('searchbox').pressSequentially(' for today');
  await page.getByRole('searchbox').press('Enter');
  await expect(page).toHaveURL(/today/);
  await expect(
    page.getByRole('region', { name: t('search.results') }).getByRole('status'),
  ).toHaveText(t('search.empty'));
  await expect(page.getByText(t('errors.CONVERSATION_NOT_FOUND'))).toHaveCount(1);
  expect(details).toEqual(['GET']);
});

test('SRC-07: membership.removed removes every cached search of that organization', async ({
  page,
  context,
  t,
  allowConsoleErrors,
}) => {
  allowConsoleErrors(/status of 403/);
  await enableTestHooks(context);
  const api = new FakeApi();
  await api.install(context);
  await openAcmeAs(page, api, t, 'MEMBER', '/search?q=release');
  await expect(page.getByRole('region', { name: t('search.results') })).toBeVisible();
  await expect
    .poll(async () => (await cachedKeys(page)).some((key) => key[2] === 'search'))
    .toBe(true);
  await expect.poll(() => api.realtime.sockets.length).toBeGreaterThan(0);
  api.removedFrom.add(ACME.id);
  api.realtime.send(membershipRemoved(ACME.workspaceId, 'removed'));
  await expect(page).toHaveURL(/\/workspaces$/);
  await expect.poll(async () => hasOrgKeys(await cachedKeys(page), ACME.id)).toBe(false);
  await page.getByRole('link', { name: GLOBEX.name }).click();
  await expectSignedIn(page, GLOBEX);
});

test('TRD 7.9: after a 429 the page says how long it waits, sends nothing meanwhile and then searches again', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of 429/);
  const api = new FakeApi();
  api.conversations.receive(DM_AHMED, 'our own plan');
  api.search.tooMany = { times: 1, retryAfterSeconds: 30 };
  await api.install(context);
  await page.clock.install();
  await openAcmeAs(page, api, t, 'MEMBER', '/search');
  await page.getByRole('searchbox').fill('plan');
  await page.getByRole('searchbox').press('Enter');
  const results = page.getByRole('region', { name: t('search.results') });
  await expect(results.getByRole('status')).toHaveText(t('search.paused'));
  await expect(results).toContainText(t('search.pausedFor', { seconds: 30 }));
  await expectNoA11yViolations(page);

  // Both searches share one limit on the server, so the people search waits too.
  await page.getByRole('combobox', { name: t('members.find.label') }).fill('sar');
  await page.clock.runFor(10_000);
  await expect(results).toContainText(t('search.pausedFor', { seconds: 20 }));
  await expect(page.getByRole('navigation').getByRole('status')).toHaveText(t('search.paused'));
  expect(api.search.requests).toHaveLength(1);
  await page.clock.runFor(21_000);
  await expect(results.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('option', { name: /^Sara/ })).toBeVisible();
  expect(api.search.requests.map((r) => r.kind).sort()).toEqual([
    'members',
    'messages',
    'messages',
  ]);
});

test('TRD 7.3: SEARCH_UNAVAILABLE shows its text after the retries, and "Try again" works', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of (503|400)/);
  const api = new FakeApi();
  api.conversations.receive(DM_AHMED, 'our own plan');
  await api.install(context);
  await page.clock.install();
  await openAcmeAs(page, api, t, 'MEMBER', '/search');
  await page.route(
    '**/search/messages?*',
    (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/problem+json',
        headers: { 'Retry-After': '1' },
        json: { status: 503, code: 'SEARCH_UNAVAILABLE', title: 'Problem' },
      }),
    { times: 4 }, // the first request and three retries
  );
  await page.getByRole('searchbox').fill('plan');
  await page.getByRole('searchbox').press('Enter');
  const alert = page.getByRole('main').getByRole('alert');
  await expect
    .poll(async () => {
      await page.clock.runFor(10_000);
      return alert.count();
    })
    .toBe(1);
  await expect(alert).toContainText(t('errors.SEARCH_UNAVAILABLE'));
  await expectNoA11yViolations(page);
  await alert.getByRole('button', { name: t('common.retry') }).click();
  await expect(
    page.getByRole('region', { name: t('search.results') }).getByRole('listitem'),
  ).toHaveCount(1);
});
