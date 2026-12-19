import { test, expect } from '../support/fixtures';
import { FakeKeycloak } from '../support/fake-keycloak';
import { FakeApi, ACME } from '../support/fake-api';
import { signIn, expectSignedIn } from '../support/auth-flow';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

test('ORG-01: a retried create sends the same Idempotency-Key and opens the new organization', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/ERR_CONNECTION_RESET|Failed to load resource/); // the lost response
  await new FakeKeycloak().install(context);
  const api = new FakeApi();
  await api.install(context);
  api.loseNextCreateResponses = 1; // the server creates it, the browser sees a network error
  await signIn(page, t);
  await page.getByRole('button', { name: new RegExp(ACME.name) }).click();
  await page.getByRole('link', { name: t('orgs.create') }).click();
  await expect(page.getByRole('heading', { level: 1, name: t('orgCreate.title') })).toBeVisible();
  await expectNoA11yViolations(page);

  const name = page.getByLabel(t('orgForm.name'), { exact: true });
  await name.fill('سلام');

  await expect(page.locator('input[name=name]:dir(rtl)')).toHaveCount(1);
  await name.fill('Initech');
  await expect(page.locator('input[name=name]:dir(ltr)')).toHaveCount(1);
  await expect(page.getByLabel(t('orgForm.slug'))).toHaveValue('initech');
  await page.getByRole('button', { name: t('orgForm.create') }).click();

  await expect.poll(() => api.orgs.some((org) => org.name === 'Initech')).toBe(true);
  const created = api.orgs.find((org) => org.name === 'Initech');
  if (!created) throw new Error('Missing organization');
  await expectSignedIn(page, created);
  expect(api.createRequests).toHaveLength(2);
  const [first, second] = api.createRequests;
  expect(first?.key).toMatch(UUID);
  expect(second?.key).toBe(first?.key);
  expect(second?.body).toEqual(first?.body);
  expect(api.orgs.filter((org) => org.name === 'Initech')).toHaveLength(1); // created once, replayed once
});

test('ORG-01: SLUG_TAKEN shows an error on the short name', async ({
  page,
  context,
  t,
  allowConsoleErrors,
  expectNoA11yViolations,
}) => {
  allowConsoleErrors(/status of 409/);
  await new FakeKeycloak().install(context);
  await new FakeApi().install(context);
  await signIn(page, t);
  await page.goto('/orgs/new');
  await page.getByLabel(t('orgForm.name'), { exact: true }).fill('Acme Design'); // suggests acme-design, which exists
  await page.getByRole('button', { name: t('orgForm.create') }).click();
  const slug = page.getByLabel(t('orgForm.slug'));
  await expect(slug).toHaveAttribute('aria-invalid', 'true');
  await expect(slug).toHaveAccessibleDescription(new RegExp(t('fields.slug.SLUG_TAKEN')));
  await expect(slug).toBeFocused();
  await expectNoA11yViolations(page);
});
