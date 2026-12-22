import { expect, test } from '../support/fixtures';
import { openPreviewComposer, sendWithEnter } from '../support/composer';

test('CHT-04: Markdown shortcuts format the text while typing, and the message shows it', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.type('**bold** _italic_ ~~gone~~ `code` [docs](https://x.example/a_b)');
  await expect(composer.locator('.composer-bold')).toHaveText('bold');
  await expect(composer.locator('.composer-italic')).toHaveText('italic');
  await expect(composer.locator('.composer-strike')).toHaveText('gone');
  await expect(composer.locator('.composer-code')).toHaveText('code');
  await expect(composer.locator('a')).toHaveText('docs');
  const body = await sendWithEnter(page, composer);
  await expect(body.locator('strong')).toHaveText('bold');
  await expect(body.locator('em')).toHaveText('italic');
  await expect(body.locator('s')).toHaveText('gone');
  await expect(body.locator('code')).toHaveText('code');
  await expect(body.locator('a')).toHaveAttribute('href', 'https://x.example/a_b');
  await expect(body.locator('a')).toHaveAttribute('title', 'https://x.example/a_b');
});

test('CHT-04: headings, lists and quotes stay text; names and addresses with "_" stay as typed', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  const lines = [
    '# title',
    '- item',
    '> quote',
    '1. one',
    '__init__ snake_case_name',
    'https://x.example/a_b_c',
  ];
  for (const [i, line] of lines.entries()) {
    if (i > 0) await page.keyboard.press('Shift+Enter');
    await page.keyboard.type(line);
  }
  await expect(composer.locator('h1, ul, ol, blockquote, .composer-bold')).toHaveCount(0);
  const body = await sendWithEnter(page, composer);
  expect(await body.innerText()).toBe(lines.join('\n'));
  await expect(body.locator('a')).toHaveAttribute('href', 'https://x.example/a_b_c');
});

test('CHT-04: a code block with ```: Enter adds lines, a closing ``` ends it', async ({
  page,
  t,
}) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.type('Query:');
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.type('```sql');
  await page.keyboard.press('Enter');
  const block = composer.locator('.composer-code-block');
  await expect(block).toBeVisible();
  await page.keyboard.type('SELECT *');
  await page.keyboard.press('Enter');
  await page.keyboard.type('  FROM t_a_b;');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('```');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Done');
  await expect(block).toHaveText('SELECT *  FROM t_a_b;');
  const body = await sendWithEnter(page, composer);
  expect(await body.locator('pre').textContent()).toBe('SELECT *\n  FROM t_a_b;\n');
  await expect(body.locator('p').last()).toHaveText('Done');
});

test('CHT-04: keyboard shortcuts toggle formats; Ctrl+U does nothing', async ({ page, t }) => {
  const composer = await openPreviewComposer(page, t);
  const bold = page.getByRole('button', { name: t('composer.tools.bold'), exact: true });
  await page.keyboard.press('ControlOrMeta+B');
  await expect(bold).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.type('b');
  await page.keyboard.press('ControlOrMeta+B');
  await expect(bold).toHaveAttribute('aria-pressed', 'false');
  for (const keys of ['ControlOrMeta+I', 'ControlOrMeta+E', 'ControlOrMeta+Shift+X']) {
    await page.keyboard.type(' ');
    await page.keyboard.press(keys);
    await page.keyboard.type('x');
    await page.keyboard.press(keys);
  }
  await page.keyboard.press('ControlOrMeta+U');
  await page.keyboard.type(' u');
  const body = await sendWithEnter(page, composer);
  expect(await body.locator('p').innerHTML()).toBe(
    '<strong>b</strong> <em>x</em> <code>x</code> <s>x</s> u',
  );
});

test('TRD 8.8: the toolbar is one Tab stop with arrow keys; Alt+F10 and Esc move between text and toolbar', async ({
  page,
  t,
  expectNoA11yViolations,
}) => {
  const composer = await openPreviewComposer(page, t);
  const toolbar = page.getByRole('toolbar', { name: t('composer.toolbar') });
  await expect(toolbar.locator('button[tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press('Alt+F10');
  await expect(toolbar.getByRole('button', { name: t('composer.tools.bold') })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  const italic = toolbar.getByRole('button', { name: t('composer.tools.italic') });
  await expect(italic).toBeFocused();
  await page.keyboard.press('Space');
  await expect(italic).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(composer).toBeFocused();
  await page.keyboard.type('slanted');
  await expect(composer.locator('.composer-italic')).toHaveText('slanted');
  await expectNoA11yViolations(page);
});

test('CHT-04: the link dialog adds, changes and removes a link, and refuses unsafe addresses', async ({
  page,
  t,
  expectNoA11yViolations,
}) => {
  const composer = await openPreviewComposer(page, t);
  await page.keyboard.type('see docs');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowLeft'); // select "docs"
  await page.keyboard.press('ControlOrMeta+K');
  const dialog = page.getByRole('dialog', { name: t('composer.link.addTitle') });
  await expect(dialog.getByLabel(t('composer.link.text'))).toHaveValue('docs');
  const address = dialog.getByLabel(t('composer.link.address'));
  await expect(address).toBeFocused();
  await expectNoA11yViolations(page);
  await address.fill('javascript:alert(1)');
  await page.keyboard.press('Enter');
  await expect(dialog.getByText(t('composer.link.invalid'))).toBeVisible();
  await expectNoA11yViolations(page);
  await address.fill('x.example/docs');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(composer).toBeFocused();
  await expect(composer.locator('a')).toHaveText('docs');
  await page.keyboard.press('ControlOrMeta+K');
  const edit = page.getByRole('dialog', { name: t('composer.link.editTitle') });
  await expect(edit.getByLabel(t('composer.link.address'))).toHaveValue('https://x.example/docs');
  await expectNoA11yViolations(page);
  await edit.getByRole('button', { name: t('composer.link.remove') }).click();
  await expect(composer.locator('a')).toHaveCount(0);
  await expect(composer).toHaveText('see docs');
});
