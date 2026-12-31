import { test, expect } from '../e2e/support/fixtures';
import { orgIdBySlug, workspaceIdBySlug, profileOf, removeMember } from './support/backend';
import { signInOnKeycloak, registerOnKeycloak, finishVerification } from './support/keycloak';
import { mailIds, waitForLink, INVITE_LINK, VERIFY_LINK, deleteMailTo } from './support/mailpit';
test('PRD F2 (integration): Olivia invites a new address; the invitee registers, verifies the email and joins Acme Design', async ({
  browser,
  request,
  t,
  expectNoA11yViolations,
}) => {
  test.setTimeout(110000);
  const run = Date.now().toString(36);
  const address = `invitee-${run}@acme.test`;
  const username = `invitee-${run}`;
  const organization = await orgIdBySlug(request, 'olivia@acme.test', 'acme-design');
  const acme = await workspaceIdBySlug(request, 'olivia@acme.test', 'acme-design');
  const olivia = await profileOf(request, 'olivia@acme.test');

  // 1. Olivia invites, in her own browser context.
  const oliviaContext = await browser.newContext();
  const guest = await browser.newContext();
  let joined = false;
  try {
    const oliviaPage = await oliviaContext.newPage();
    await signInOnKeycloak(oliviaPage, t, 'olivia@acme.test');
    const beforeInvite = await mailIds(request, address);
    await oliviaPage.goto(`/o/${organization}/invitations`);
    await oliviaPage.getByRole('button', { name: t('invite.open') }).click();
    await oliviaPage.getByLabel(t('invite.addresses')).fill(address);
    await oliviaPage.getByRole('button', { name: t('invite.send') }).click();
    await expect(oliviaPage.getByRole('cell', { name: address })).toBeVisible();
    const link = await waitForLink(request, {
      address,
      subject: `Join Acme Design on ${t('app.name')}`,
      before: beforeInvite,
      pattern: INVITE_LINK,
    });

    // 2. The invitee, in a fresh context (never signed in).

    const page = await guest.newPage();
    await page.goto(link);
    await expect(page).toHaveURL('http://127.0.0.1:3000/invite'); // the fragment is gone
    await expect(
      page.getByRole('heading', {
        name: t('invite.previewTitle', { inviter: olivia.displayName, org: 'Acme Design' }),
      }),
    ).toBeVisible();
    await expectNoA11yViolations(page);
    const beforeVerify = await mailIds(request, address);
    await page.getByRole('button', { name: t('home.createAccount') }).click();
    await registerOnKeycloak(page, { email: address, firstName: 'Fiona', lastName: 'Invitee' });
    const verify = await waitForLink(request, {
      address,
      subject: 'Verify email',
      before: beforeVerify,
      pattern: VERIFY_LINK,
    });
    const tab = await guest.newPage(); // Q5: a NEW tab, as many mail programs open the link; local storage is shared
    await tab.goto(verify);
    await finishVerification(tab, t, address);
    await expectNoA11yViolations(tab);
    await tab.getByLabel(t('invite.username')).fill(username);
    // Clean up even if the app fails to navigate after the server accepts the invitation.
    const [accept] = await Promise.all([
      tab.waitForResponse(
        (response) => response.request().method() === 'POST' && response.url().endsWith('/accept'),
        { timeout: 10000 },
      ),
      tab.getByRole('button', { name: t('invite.join', { org: 'Acme Design' }) }).click(),
    ]);
    joined = accept.ok();
    expect(joined).toBe(true);
    await expect(tab).toHaveURL(new RegExp(`/w/${acme}$`));
    await expect(
      tab.getByRole('navigation', { name: t('shell.navigation') }).getByText(`@${username}`),
    ).toBeVisible();
    expect(await tab.evaluate(() => localStorage.getItem('comms.invite.pending') === null)).toBe(
      true,
    );
  } finally {
    try {
      if (joined) {
        const invitee = await profileOf(request, address);
        await removeMember(request, 'olivia@acme.test', acme, invitee.userId);
      }
    } finally {
      await Promise.all([deleteMailTo(request, address), oliviaContext.close(), guest.close()]);
    }
  }
});
