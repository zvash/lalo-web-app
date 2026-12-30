import { devices } from '@playwright/test';
import { expect, test } from '../support/fixtures';
import { lastBody, openPreviewComposer, pasteTypes, sendWithEnter } from '../support/composer';

test('TRD 10.6: pasting HTML inserts only its plain text', async ({ page, t }) => {
  const composer = await openPreviewComposer(page, t);
  await pasteTypes(page, {
    'text/html':
      '<b>Bold</b><img src="x" onerror="window.__pasted = true"><table style="position:fixed;inset:0"><tr><td>cell</td></tr></table>',
    'text/plain': 'Bold\ncell',
    'application/x-lexical-editor': JSON.stringify({
      namespace: 'comms-composer',
      nodes: [{ type: 'heading', tag: 'h1', version: 1, children: [] }],
    }),
  });
  await expect(composer.locator('p')).toHaveText(['Bold', 'cell']);
  await expect(composer.locator('b, strong, .composer-bold, img, table, h1, [style]')).toHaveCount(
    0,
  );
  expect(await page.evaluate(() => '__pasted' in window)).toBe(false);
  const body = await sendWithEnter(page, composer);
  expect(await body.innerText()).toBe('Bold\ncell');
});

test('TRD 8.5: pasted Markdown stays text; an address pasted over selected text makes a link', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  await pasteTypes(page, { 'text/plain': '**not bold** ' });
  await page.keyboard.type('docs');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft');
  await pasteTypes(page, { 'text/plain': 'https://x.example/docs' });
  await expect(composer.locator('a')).toHaveText('docs');
  const body = await sendWithEnter(page, composer);
  expect(await body.innerText()).toBe('**not bold** docs');
  await expect(body.locator('a')).toHaveAttribute('href', 'https://x.example/docs');
});

test('TRD 8.5: pasted lines in a code block stay in the block', async ({ page, t }) => {
  const composer = await openPreviewComposer(page, t);
  await page.getByRole('button', { name: t('composer.tools.codeBlock') }).click();
  await pasteTypes(page, { 'text/plain': 'a {\n\tb\n\n\n}' });
  await expect(composer.locator('.composer-code-block')).toHaveCount(1);
  await expect(composer.locator('p')).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(composer).toHaveText('');
  expect(await lastBody(page).locator('pre').textContent()).toBe('a {\n\tb\n\n\n}\n');
});

test('CHT-03: Enter during an IME composition does not send', async ({ page, t }) => {
  const composer = await openPreviewComposer(page, t);
  const rows = await page
    .getByTestId('timeline')
    .locator('li')
    .first()
    .getAttribute('aria-setsize');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'にほん', selectionStart: 3, selectionEnd: 3 });
  await expect(composer).toHaveText('にほん');
  await page.keyboard.press('Enter');
  await expect(composer).toContainText('にほん'); // still in the composer
  await expect(page.getByTestId('timeline').locator('li').first()).toHaveAttribute(
    'aria-setsize',
    rows ?? '',
  );
  await cdp.send('Input.insertText', { text: '日本' }); // the IME commits
  await expect(composer).toHaveText('日本');
  const body = await sendWithEnter(page, composer);
  await expect(body).toHaveText('日本');
});

test('TRD 8.4: Persian and English lines keep their own direction in the editor and in the message', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.type('سلام **دنیا**');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('Hello world');
  const lines = composer.locator('p');
  await expect(lines).toHaveCount(2);
  const direction = (el: Element) => (el.matches(':dir(rtl)') ? 'rtl' : 'ltr');
  expect(await lines.nth(0).evaluate(direction)).toBe('rtl');
  expect(await lines.nth(1).evaluate(direction)).toBe('ltr');
  expect(await page.locator('html').getAttribute('dir')).toBe('ltr');
  const body = await sendWithEnter(page, composer);
  await expect(body.locator('strong')).toHaveText('دنیا');
  // One paragraph with two lines: the Persian line starts further right than the English one.
  const starts = await body.locator('p').evaluate((p) => {
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    const startOf = (needle: string) => {
      walker.currentNode = p;
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        const at = node.textContent?.indexOf(needle) ?? -1;
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + 1);
        return range.getBoundingClientRect().x;
      }
      return NaN;
    };
    return { persian: startOf('س'), english: startOf('H'), left: p.getBoundingClientRect().x };
  });
  expect(starts.persian).toBeGreaterThan(starts.english + 100);
  expect(starts.english - starts.left).toBeLessThan(5);
});

test('CHT-03: the counter shows from 9,000 characters and Send stops above 10,000', async ({
  page,
  t,
  expectNoA11yViolations,
}) => {
  const composer = await openPreviewComposer(page, t);
  const send = page.getByRole('button', { name: t('composer.send') });
  await page.keyboard.insertText('😀'.repeat(8_999));
  await expect(page.getByText('of 10,000')).toHaveCount(0);
  await page.keyboard.insertText('a');
  await expect(page.getByText('9,000 of 10,000')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: t('composer.nearLimit') })).toHaveCount(
    1,
  );
  await page.keyboard.insertText('b'.repeat(1_000));
  await expect(send).toBeEnabled();
  await page.keyboard.type('c');
  await expect(page.getByText('10,001 of 10,000')).toBeVisible();
  await expect(page.getByText(t('composer.tooLong'))).toBeVisible();
  await expect(send).toBeDisabled();
  await page.keyboard.press('Enter'); // nothing is sent and nothing is lost
  await expect(composer).toContainText('bc');
  await expectNoA11yViolations(page);
  await page.keyboard.press('Backspace');
  await expect(send).toBeEnabled();
});

test.describe('touch device', () => {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

  test('TRD 8.5: Enter adds a line on a touch device and the button sends', async ({ page, t }) => {
    await page.goto('/dev/preview');
    const composer = page.getByRole('textbox');
    await composer.tap();
    await page.keyboard.type('one');
    await page.keyboard.press('Enter');
    await page.keyboard.type('two');
    await expect(composer.locator('p')).toHaveText(['one', 'two']);
    await expect(composer).toHaveAccessibleDescription(t('composer.touchHint'));
    await page.getByRole('button', { name: t('composer.send') }).tap();
    await expect(composer).toHaveText('');
    expect(await lastBody(page).innerText()).toBe('one\ntwo');
  });
});

test('TRD 10.6: paste and drop read only plain text even when it is absent', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  for (const kind of ['paste', 'insertFromDrop']) {
    for (const plain of [false, true]) {
      const reads = await composer.evaluate(
        (element, { kind, plain }) => {
          const data = new DataTransfer();
          data.setData('text/html', '<b>rich</b>');
          data.setData('application/x-lexical-editor', '{}');
          data.setData('text/uri-list', 'https://example.org/');
          if (plain) data.setData('text/plain', 'plain');
          const types: string[] = [];
          const read = data.getData.bind(data);
          data.getData = (type: string) => {
            types.push(type);
            return read(type);
          };
          const options = { bubbles: true, cancelable: true };
          element.dispatchEvent(
            kind === 'paste'
              ? new ClipboardEvent('paste', { ...options, clipboardData: data })
              : new InputEvent('beforeinput', { ...options, inputType: kind, dataTransfer: data }),
          );
          return types;
        },
        { kind, plain },
      );
      expect(reads).toContain('text/plain');
      expect(reads.filter((type) => type !== 'text/plain' && type !== 'text')).toEqual([]);
      await expect(composer).toHaveText(plain ? 'plain' : '');
      if (plain) {
        await composer.press('ControlOrMeta+a');
        await composer.press('Backspace');
      }
    }
  }
});

test('CHT-03: clicking Send waits for the IME to commit', async ({ page, t }) => {
  const composer = await openPreviewComposer(page, t);
  const send = page.getByRole('button', { name: t('composer.send') });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'にほん', selectionStart: 3, selectionEnd: 3 });
  await expect(composer).toHaveText('にほん');
  await send.click();
  await expect(composer).toHaveText('にほん');
  await expect(lastBody(page)).not.toHaveText('にほん');
  await cdp.send('Input.insertText', { text: '日本' });
  await expect(composer).toHaveText('日本');
  await send.click();
  await expect(lastBody(page)).toHaveText('日本');
});

test('CHT-03: an empty code block cannot be sent by button or shortcut', async ({ page, t }) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.type('```sql');
  await page.keyboard.press('Enter');
  const code = composer.locator('.composer-code-block');
  await expect(code).toBeVisible();
  const send = page.getByRole('button', { name: t('composer.send') });
  await expect(send).toBeDisabled();
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(code).toBeVisible();
  await page.keyboard.type('  ');
  await expect(send).toBeDisabled();
  await page.keyboard.type('x');
  await expect(send).toBeEnabled();
});

test('CHT-04: pasting a URL replaces selected code literally', async ({ page, t }) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.type('```');
  await page.keyboard.press('Enter');
  await page.keyboard.type('abc');
  await page.keyboard.press('Shift+ArrowLeft');
  await pasteTypes(page, { 'text/plain': 'https://example.org' });
  await expect(composer.locator('.composer-code-block')).toHaveText('abhttps://example.org');
  await expect(composer.locator('a')).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(lastBody(page).locator('pre')).toHaveText('abhttps://example.org');
});

for (const width of [320, 360]) {
  test(`TRD 8.2: toolbar, counter and Send fit at ${width}px`, async ({ page, t }) => {
    await page.setViewportSize({ width, height: 740 });
    await openPreviewComposer(page, t);
    const send = page.getByRole('button', { name: t('composer.send') });
    let previous = 0;
    for (const size of [9000, 10000, 10001]) {
      await page.keyboard.insertText('a'.repeat(size - previous));
      previous = size;
      const counter = page.getByText(
        t('composer.counter', { used: size.toLocaleString('en'), max: '10,000' }),
      );
      await expect(counter).toBeVisible();
      for (const element of [send, counter, page.getByRole('toolbar')])
        await expect(element).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
    }
  });
}
