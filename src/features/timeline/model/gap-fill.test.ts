import { it, expect } from 'vitest';
import { fillGap } from './gap-fill';
import { message, page } from './fixtures.test-data';
it('CHT-09: fills the exclusive gap', async () => {
  expect(await fillGap(() => Promise.resolve(page(2)), 1, 3)).toMatchObject({
    messages: [message(2)],
  });
});
it('Q5: stop after five pages', async () => {
  expect(
    (await fillGap((i) => Promise.resolve({ ...page(i + 1), hasMore: true }), 1, 10)).kind,
  ).toBe('tooLarge');
});
