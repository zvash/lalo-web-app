import { expect, test } from '../support/fixtures';
// e2e/shared/dialog.spec.ts
test('TRD 8.8: Tab stays inside, Esc closes and focus returns to the opener', async ({
  page,
  t,
  expectNoA11yViolations,
}) => {
  await page.goto('/dev/preview');
  const opener = page.getByRole('button', { name: t('preview.dialogOpen') });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: t('preview.dialogTitle') });
  await expect(dialog).toBeVisible();
  await expectNoA11yViolations(page);

  // three focusable controls: 6 presses forward and 6 backward never leave the dialog
  for (const key of [...Array<string>(6).fill('Tab'), ...Array<string>(6).fill('Shift+Tab')]) {
    await page.keyboard.press(key);
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('TRD 8.8: the page behind an open dialog cannot be used', async ({ page, t }) => {
  await page.goto('/dev/preview');
  const opener = page.getByRole('button', { name: t('preview.dialogOpen') });
  const box = await opener.boundingBox();
  if (box === null) throw new Error('The opener has no box.');
  await opener.click();
  // showModal() was used (not a non-modal <dialog open>) …
  expect(await page.getByRole('dialog').evaluate((node) => node.matches(':modal'))).toBe(true);
  // … and a click where the opener is lands on the dialog or its backdrop, never on the page behind.
  const blocked = await page.evaluate(
    ({ x, y }) => (document.elementFromPoint(x, y)?.closest('dialog') ?? null) !== null,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
  expect(blocked).toBe(true);
});
