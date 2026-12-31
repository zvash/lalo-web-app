import { test, expect } from '../support/fixtures';
import { FakeApi } from '../support/fake-api';
import { FakeKeycloak } from '../support/fake-keycloak';
import { TOKEN } from '../support/fake-invitations';
import { cachedKeys, enableTestHooks } from '../support/test-hooks';
import { signIn } from '../support/auth-flow';
const INVITED_ORG = {
  workspaceId: '0193a2c4-0000-7000-8000-00000000b003',
  name: 'تیم نمونه',
  id: '0193a2c4-0000-7000-8000-00000000a003',
};
test('ORG-05: preview → sign in → accept opens the organization; the token never leaks', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  const keycloak = new FakeKeycloak();
  const api = new FakeApi();
  await enableTestHooks(context);
  await keycloak.install(context);
  await api.install(context);
  const seen: { path: string; url: string; referer: string; auth: boolean }[] = [];
  page.on('request', (request) => {
    const headers = request.headers();
    seen.push({
      url: request.url(),
      path: new URL(request.url()).pathname,
      referer: headers.referer ?? '',
      auth: 'authorization' in headers,
    });
  });

  await page.goto(`/invite#${TOKEN}`);
  await expect(
    page.getByRole('heading', {
      name: t('invite.previewTitle', { inviter: 'Olivia', org: INVITED_ORG.name }),
    }),
  ).toBeVisible();
  await expectNoA11yViolations(page);
  await expect(page.locator('h1 bdi:dir(rtl)')).toHaveText(INVITED_ORG.name);
  await expect(page.locator('h1 bdi:dir(ltr)')).toHaveText('Olivia');
  expect(JSON.stringify(await cachedKeys(page)).includes(TOKEN)).toBe(false);
  await page.getByRole('button', { name: t('home.signIn') }).click();
  await expect(page).toHaveURL(/\/invite$/); // returnTo, through the fake Keycloak and /callback
  await expect(page.getByLabel(t('invite.username'))).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: t('invite.join', { org: INVITED_ORG.name }) }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${INVITED_ORG.workspaceId}$`));

  const preview = '/v1/invitations/' + TOKEN;
  const paths = seen.filter((r) => r.url.includes(TOKEN)).map((r) => new URL(r.url));
  expect(paths.some((u) => u.pathname === preview)).toBe(true);
  expect(paths.some((u) => u.pathname === preview + '/accept')).toBe(true);
  expect(
    paths.every(
      (u) =>
        u.origin === new URL(page.url()).origin &&
        !u.search &&
        !u.hash &&
        (u.pathname === preview || u.pathname === preview + '/accept'),
    ),
  ).toBe(true);
  expect(seen.filter((r) => r.path === `/v1/invitations/${TOKEN}`).every((r) => !r.auth)).toBe(
    true,
  );
  expect(seen.some((r) => r.referer.includes(TOKEN))).toBe(false);
  expect(page.url().includes(TOKEN)).toBe(false);
  expect((keycloak.authorizeParams?.toString() ?? '').includes(TOKEN)).toBe(false);
  const storage = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  expect(storage.includes(TOKEN)).toBe(false);
  expect(storage).not.toContain('comms.invite.pending');
  expect(JSON.stringify(await cachedKeys(page)).includes(TOKEN)).toBe(false);
});

const ACCEPT_ERRORS = [
  { status: 403, code: 'INVITATION_EMAIL_MISMATCH', final: true },
  { status: 404, code: 'INVITATION_NOT_FOUND', final: true },
  { status: 409, code: 'INVITATION_ALREADY_USED', final: true },
  { status: 409, code: 'MEMBER_LIMIT_REACHED', final: true },
  { status: 409, code: 'PROFILE_EMAIL_CONFLICT', final: true },
  { status: 410, code: 'INVITATION_EXPIRED', final: true },
  { status: 403, code: 'EMAIL_NOT_VERIFIED', final: false },
  { status: 500, code: 'INTERNAL_ERROR', final: false },
] as const;
for (const { status, code, final } of ACCEPT_ERRORS) {
  test(`ORG-05: accept ${code} shows its text and ${final ? 'clears' : 'keeps'} the token`, async ({
    page,
    context,
    t,
    allowConsoleErrors,
    expectNoA11yViolations,
  }) => {
    allowConsoleErrors(new RegExp('status of ' + String(status)));
    const api = new FakeApi();
    api.invitations.acceptProblem = { status, code };
    await api.install(context);
    await new FakeKeycloak().install(context);
    await signIn(page, t);
    await page.goto('/invite#' + TOKEN);
    await page.getByRole('button', { name: t('invite.join', { org: INVITED_ORG.name }) }).click();
    if (code === 'INVITATION_EMAIL_MISMATCH')
      await expect(page.getByRole('button', { name: t('auth.signOut') })).toBeVisible();
    if (code === 'INVITATION_ALREADY_USED')
      await expect(page.getByRole('link', { name: t('invite.openWorkspaces') })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveText(t(`errors.${code}`));
    const kept = await page.evaluate(() => localStorage.getItem('comms.invite.pending') !== null);
    expect(kept).toBe(!final);
    await expectNoA11yViolations(page);
  });
}
for (const [status, code] of [
  [404, 'INVITATION_NOT_FOUND'],
  [410, 'INVITATION_EXPIRED'],
  [409, 'INVITATION_ALREADY_USED'],
  [429, 'RATE_LIMITED'],
] as const) {
  test(`ORG-06: preview ${code} gives the right next step`, async ({
    page,
    context,
    t,
    allowConsoleErrors,
    expectNoA11yViolations,
  }) => {
    allowConsoleErrors(new RegExp('status of ' + String(status)));
    const api = new FakeApi();
    api.invitations.previewProblem = { status, code };
    await api.install(context);
    if (status === 429) await page.clock.install();
    await page.goto('/invite#' + TOKEN);
    if (status === 429) {
      await expect
        .poll(async () => {
          await page.clock.fastForward(5000);
          return api.invitations.previewAuth.length;
        })
        .toBe(4);
    }
    await expect(page.getByRole('alert')).toContainText(t('errors.' + code));
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('comms.invite.pending') !== null))
      .toBe(status === 429);
    await expectNoA11yViolations(page);
    if (status === 429) {
      api.invitations.previewProblem = null;
      await page.getByRole('button', { name: t('common.retry') }).click();
      await expect(page.getByRole('button', { name: t('home.signIn') })).toBeVisible();
    }
  });
}
test('ORG-17: registration returns to Join and a taken username can be changed', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of 409/);
  const api = new FakeApi();
  api.invitations.takenUsernames.add('taken');
  await api.install(context);
  const keycloak = new FakeKeycloak();
  await keycloak.install(context);
  await page.goto('/invite#' + TOKEN);
  await page.getByRole('button', { name: t('home.createAccount') }).click();
  const input = page.getByLabel(t('invite.username'));
  await expect(input).toBeVisible();
  expect(keycloak.authorizeParams?.get('prompt')).toBe('create');
  await expect(page).toHaveURL(/\/invite$/);
  const join = page.getByRole('button', { name: t('invite.join', { org: INVITED_ORG.name }) });
  await input.fill('taken');
  await join.click();
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText(t('errors.USERNAME_TAKEN'))).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('comms.invite.pending') !== null)).toBe(
    true,
  );
  await expectNoA11yViolations(page);
  await input.fill('Ines.K');
  await join.click();
  await expect(page.getByRole('navigation').getByText('@ines.k')).toBeVisible();
  expect(api.invitations.acceptBodies).toEqual([{ username: 'taken' }, { username: 'ines.k' }]);
});
test('ORG-05: signed in without a pending link', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await new FakeApi().install(context);
  await new FakeKeycloak().install(context);
  await signIn(page, t);
  await page.goto('/invite');
  await expect(page.getByText(t('invite.missingSignedIn'))).toBeVisible();
  await expectNoA11yViolations(page);
});
