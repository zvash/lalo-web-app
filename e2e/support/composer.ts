import type { Locator, Page } from '@playwright/test';
import { expect, type Translate } from './fixtures';

/** The design preview has the real composer and timeline, without a sign-in. */
export async function openPreviewComposer(page: Page, t: Translate): Promise<Locator> {
  await page.goto('/dev/preview');
  const composer = page.getByRole('textbox', {
    name: t('composer.label', { name: 'Release team' }),
  });
  await composer.click();
  return composer;
}

/** The body of the newest message in the timeline. */
export function lastBody(page: Page): Locator {
  return page.getByTestId('timeline').locator('li[data-key]').last().locator('.message-body');
}

/** Send with Enter and wait until the composer is empty and the message is on screen. */
export async function sendWithEnter(page: Page, composer: Locator): Promise<Locator> {
  await page.keyboard.press('Enter');
  await expect(composer).toHaveText('');
  const body = lastBody(page);
  await expect(body).toBeInViewport();
  return body;
}

/**
 * A real copy and paste. The page puts exactly these types on the clipboard, as another site could, and the browser
 * delivers them with Ctrl+V. (navigator.clipboard.write() would clean the HTML first.)
 */
export async function pasteTypes(page: Page, types: Readonly<Record<string, string>>) {
  await page.evaluate((data) => {
    document.addEventListener(
      'copy',
      (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        for (const [type, value] of Object.entries(data)) event.clipboardData?.setData(type, value);
      },
      { capture: true, once: true },
    );
  }, types);
  await page.keyboard.press('ControlOrMeta+C');
  await page.keyboard.press('ControlOrMeta+V');
}
