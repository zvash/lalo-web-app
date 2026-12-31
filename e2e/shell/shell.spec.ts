import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi, ACME, GLOBEX } from '../support/fake-api';
import { signIn, expectSignedIn } from '../support/auth-flow';
test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('shell: at 390 × 844 shows one pane with a back button that points to the start', async ({
    page,
    context,
    t,
    expectNoA11yViolations,
  }) => {
    await new FakeKeycloak().install(context);
    await new FakeApi().install(context);
    await signIn(page, t);

    const sidebar = page.getByTestId('sidebar');
    const main = page.getByTestId('main');
    await expect(sidebar).toBeVisible();
    await expect(main).toBeHidden();
    await expectNoA11yViolations(page);

    await page.getByRole('link', { name: t('shell.settings') }).click();
    await expect(sidebar).toBeHidden();
    await expect(
      page.getByRole('heading', { level: 1, name: t('orgSettings.title') }),
    ).toBeFocused();

    const back = page.getByRole('link', { name: t('shell.back') });
    const box = await back.boundingBox();
    expect(box).not.toBeNull();
    if (box) expect(box.x + box.width / 2 < 390 / 2).toBe(true); // at the start (left) edge; nothing mirrors (Q1)
    await expectNoA11yViolations(page);

    await back.click();
    await expect(page).toHaveURL(new RegExp(`/w/${ACME.workspaceId}$`));
    await expect(sidebar).toBeVisible();
    await expect(page.getByRole('button', { name: new RegExp(ACME.name) })).toBeFocused();
  });
});

test('USR-04: switch organizations and keep the sidebar on the left with Persian content', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  const other = { ...GLOBEX, name: 'شرکت آکمه' };
  api.orgs = [{ ...ACME }, other];
  await api.install(context);
  await signIn(page, t);
  const button = page.getByRole('button').filter({ hasText: t('switcher.label') });
  await expect(button.locator('[dir=auto]:dir(ltr)')).toHaveText(ACME.name);
  await expectNoA11yViolations(page);
  await button.click();
  const link = page.getByRole('link', { name: other.name });
  await expect(link).toBeVisible();
  await expectNoA11yViolations(page);
  await link.click();
  await expectSignedIn(page, other);
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(button.locator('[dir=auto]:dir(rtl)')).toHaveText(other.name);
  await expect(page.getByRole('heading', { name: other.name })).toBeVisible();
  const sidebar = await page.getByTestId('sidebar').boundingBox();
  const main = await page.getByTestId('main').boundingBox();
  expect(sidebar && main && sidebar.x + sidebar.width <= main.x).toBe(true);
  await expectNoA11yViolations(page);
});
test('TRD 8.8: keyboard navigation focuses the page heading', async ({
  page,
  context,
  t,
  expectNoA11yViolations,
}) => {
  await new FakeKeycloak().install(context);
  await new FakeApi().install(context);
  await signIn(page, t);
  const settings = page.getByRole('link', { name: t('shell.settings') });
  await settings.press('Enter');
  await expect(page.getByRole('heading', { name: t('orgSettings.title') })).toBeFocused();
  await expect(settings).toHaveAttribute('aria-current', 'page');
  await expectNoA11yViolations(page);
});
