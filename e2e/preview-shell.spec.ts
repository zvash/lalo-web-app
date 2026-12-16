import { expect, test } from './support/fixtures';

/**
 * Checks of the design preview (/dev/preview): layout direction, virtualization with
 * dynamic row heights, and the composer. These are behavior checks, not screenshots
 * (TRD section 9.5).
 */
test.describe('design preview shell', () => {
  test.beforeEach(async ({ page, t }) => {
    await page.goto('/dev/preview');
    await expect(
      page.getByRole('region', { name: t('shell.messages', { name: 'Release team' }) }),
    ).toBeVisible();
  });

  test('mirrors the layout in RTL', async ({ page, isRtl, viewport }) => {
    test.skip((viewport?.width ?? 0) < 768, 'The sidebar is hidden on small screens.');
    const sidebar = await page.getByTestId('sidebar').boundingBox();
    const main = await page.getByTestId('main').boundingBox();
    expect(sidebar && main).toBeTruthy();
    if (sidebar && main) {
      // LTR: sidebar on the left. RTL: sidebar on the right.
      expect(sidebar.x < main.x).toBe(!isRtl);
    }
  });

  test('renders only the visible rows of 2,000 messages', async ({ page }) => {
    const rows = page.getByTestId('timeline').locator('li[data-index]');
    await expect(rows.first()).toBeVisible();
    const count = await rows.count();
    expect(count).toBeGreaterThan(5);
    expect(count).toBeLessThan(80);
  });

  test('starts at the newest message and rows never overlap', async ({ page }) => {
    const timeline = page.getByTestId('timeline');
    const total = Number(await timeline.locator('li').first().getAttribute('aria-setsize'));
    await expect(timeline.locator(`li[aria-posinset="${String(total)}"]`)).toBeInViewport();

    // Scroll up through many rows of different heights. When the virtualizer has measured
    // the new rows (measureElement), no two rendered rows may overlap.
    await timeline.evaluate((el) => {
      el.scrollTop = el.scrollTop - 6_000;
    });
    const overlaps = () =>
      timeline.locator('li[data-index]').evaluateAll((items) => {
        const boxes = items
          .map((item) => ({
            index: Number(item.getAttribute('data-index')),
            rect: item.getBoundingClientRect(),
          }))
          .sort((a, b) => a.index - b.index);
        return boxes
          .slice(1)
          .filter((box, i) => box.rect.top < (boxes[i]?.rect.bottom ?? 0) - 1)
          .map((box) => box.index);
      });
    await expect.poll(overlaps).toEqual([]);
  });

  test('gives Persian and English paragraphs their own direction (dir="auto")', async ({
    page,
  }) => {
    const paragraphs = page.getByTestId('timeline').locator('.message-body p');
    const persian = paragraphs.filter({ hasText: /^\p{Script=Arabic}/u }).first();
    const english = paragraphs.filter({ hasText: /^[A-Za-z]/ }).first();
    await expect(persian).toHaveAttribute('dir', 'auto');
    expect(await persian.evaluate((el) => el.matches(':dir(rtl)'))).toBe(true);
    expect(await english.evaluate((el) => el.matches(':dir(ltr)'))).toBe(true);
  });

  test('Enter sends, Shift+Enter adds a new line, and the view follows the new message', async ({
    page,
    t,
  }) => {
    const composer = page.getByRole('textbox', {
      name: t('composer.label', { name: 'Release team' }),
    });
    await composer.click();
    await page.keyboard.type('first line');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('second line');
    await page.keyboard.press('Enter');

    const timeline = page.getByTestId('timeline');
    const sent = timeline.locator('.message-body p', { hasText: 'first line' });
    await expect(sent).toBeInViewport();
    expect(await sent.textContent()).toBe('first line\nsecond line');
    await expect(composer).toHaveText('');
  });

  test('does not send blank text', async ({ page, t }) => {
    const send = page.getByRole('button', { name: t('composer.send') });
    await expect(send).toBeDisabled();
    const composer = page.getByRole('textbox', {
      name: t('composer.label', { name: 'Release team' }),
    });
    await composer.click();
    await page.keyboard.type('   ');
    await expect(send).toBeDisabled();
  });

  test('gives a Persian paragraph in the composer the RTL direction', async ({ page, t }) => {
    const composer = page.getByRole('textbox', {
      name: t('composer.label', { name: 'Release team' }),
    });
    await composer.click();
    await page.keyboard.type('سلام دنیا');
    const paragraph = composer.locator('p').first();
    await expect(paragraph).toHaveAttribute('dir', 'auto');
    expect(await paragraph.evaluate((el) => el.matches(':dir(rtl)'))).toBe(true);
  });

  test('shows message HTML as text (no script runs)', async ({ page }) => {
    const timeline = page.getByTestId('timeline');
    await expect(timeline.locator('script, img, iframe')).toHaveCount(0);
  });

  test('has no accessibility violations', async ({ page, expectNoA11yViolations }) => {
    await expectNoA11yViolations(page);
  });
});
