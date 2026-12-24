import { expect, it } from 'vitest';
import { takeQueryWords } from './query-words';

const ids = new Map([
  ['ines', 'id-ines'],
  ['maria.k', 'id-maria'],
]);
const take = (raw: string) => takeQueryWords(raw, (username) => ids.get(username) ?? null);

it('SRC-09: the query of PRD flow F6 becomes a phrase and two filters', () => {
  expect(take('"release plan" from:@ines after:2026-11-01')).toEqual({
    text: '"release plan"',
    from: 'id-ines',
    after: '2026-11-01',
  });
});

it.each([
  ['plan from:Maria.K', { text: 'plan', from: 'id-maria' }], // the @ is optional, capitals do not matter
  [
    'FROM:@ines BEFORE:2026-12-01 برنامه',
    { text: 'برنامه', from: 'id-ines', before: '2026-12-01' },
  ],
  ['a after:2026-02-01 b after:2026-01-01', { text: 'a b', after: '2026-02-01' }], // the narrower one
  ['before:2026-02-01 before:2026-01-01', { text: '', before: '2026-01-01' }],
  ['from:@ines from:maria.k from:ines', { text: 'from:maria.k', from: 'id-ines' }], // nobody is both
  ['plan from:@nobody', { text: 'plan from:@nobody' }], // unknown here: the server decides
  ['plan after:yesterday before:2026-02-30', { text: 'plan after:yesterday before:2026-02-30' }],
  ['"from:@ines"', { text: '"from:@ines"' }], // quoted: text
  ['"open phrase from:@ines', { text: '"open phrase from:@ines' }],
  ['from: @ines', { text: 'from: @ines' }],
  ['https://x.example/before:1', { text: 'https://x.example/before:1' }],
  ['   ', { text: '' }],
])('SRC-09: %j', (raw, expected) => {
  expect(take(raw)).toEqual(expected);
});

it('SRC-09: a very long text is read in linear time', () => {
  const long = 'from:@ines '.repeat(20_000) + '"'.repeat(20_001);
  const start = performance.now();
  take(long);
  expect(performance.now() - start).toBeLessThan(1_000);
});
