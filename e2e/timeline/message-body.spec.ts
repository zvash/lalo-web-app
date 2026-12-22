import { expect, test } from '../support/fixtures';
import { openPreviewComposer, sendWithEnter } from '../support/composer';

test('TRD 8.4: code and links in a Persian sentence keep their own character order', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.insertText('تابع ');
  await page.keyboard.type('`getUser()`');
  await page.keyboard.insertText(' را ببین');
  const body = await sendWithEnter(page, composer);
  const order = await body.locator('code').evaluate((code) => {
    const text = code.firstChild;
    if (text === null) return [];
    return ['g', '(', ')'].map((char) => {
      const at = text.textContent?.indexOf(char) ?? 0;
      const range = document.createRange();
      range.setStart(text, at);
      range.setEnd(text, at + 1);
      return range.getBoundingClientRect().x;
    });
  });
  expect(order).toEqual([...order].sort((a, b) => a - b)); // g … ( … ) from left to right
  expect(await body.locator('p').evaluate((p) => p.matches(':dir(rtl)'))).toBe(true);
});

test('F7: long words and long addresses wrap inside the row on a narrow screen', async ({
  page,
  t,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.insertText(`${'x'.repeat(300)} https://x.example/${'path-'.repeat(60)}`);
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('```');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('y'.repeat(300));
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(composer).toHaveText('');
  const overflow = await page
    .getByTestId('timeline')
    .evaluate((area) => area.scrollWidth - area.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('CHT-04: blank lines keep their height between Persian and English paragraphs', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.insertText('سلام');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('English');
  const body = await sendWithEnter(page, composer);
  const lines = body.locator('p');
  await expect(lines).toHaveCount(3);
  await expect(body.locator('p:dir(rtl)')).toHaveText('سلام');
  await expect(body.locator('p:dir(ltr)').last()).toHaveText('English');
  const heights = await lines.evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().height),
  );
  expect(heights[1]).toBe(3 * (heights[0] ?? 0));
});
