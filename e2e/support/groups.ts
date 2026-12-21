import type { Locator, Page } from '@playwright/test';
import { expect, type Translate } from './fixtures';
import type { FakeApi } from './fake-api';
import { ME_ID } from './people';
import { SARA, GROUP_RELEASE } from './chat-data';

export const NASRIN = '00000000-0000-4000-8000-100000000006'; // nickname نسرین (right to left)
export const LEA = '00000000-0000-4000-8000-100000000007';

/** Another active member of Acme Design, so the people picker has someone new to offer. */
export function addMember(api: FakeApi, userId: string, username: string, nickname: string | null) {
  api.members.list.push({
    userId,
    username,
    nickname,
    role: 'MEMBER',
    status: 'ACTIVE',
    email: `${username}@acme.test`,
    joinedAt: '2026-12-06T09:00:00Z',
    endedAt: null,
  });
}
export const addNasrin = (api: FakeApi) => {
  addMember(api, NASRIN, 'nasrin', 'نسرین');
};

/** Make me the creator of "Release team" (Sara stays a member). */
export function makeMeCreator(api: FakeApi): void {
  for (const row of api.conversations.find(GROUP_RELEASE).group ?? []) {
    if (row.userId === ME_ID) row.role = 'CREATOR';
    if (row.userId === SARA) row.role = 'MEMBER';
  }
}

/** The header button of an open group opens its details (Q13). */
export async function openDetails(page: Page, t: Translate, count: number, name = 'Release team') {
  await page
    .getByRole('button', {
      name: t(count === 1 ? 'groups.details_one' : 'groups.details_other', { count }),
    })
    .click();
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Choose people in a picker by the label people see (click = mousedown: focus stays in the box). */
export async function choose(scope: Locator | Page, t: Translate, ...names: RegExp[]) {
  const box = scope.getByRole('combobox', { name: t('groups.people') });
  for (const name of names) {
    await box.click();
    await scope.getByRole('option', { name }).click();
  }
}
