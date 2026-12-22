import { expect, it } from 'vitest';
import { createDraftStore } from './drafts';

it('TRD 7.1: a draft belongs to one conversation and blank text removes it', () => {
  const drafts = createDraftStore();
  drafts.set('o', 'a', 'سلام **دنیا**');
  drafts.set('o', 'b', 'other');
  expect(drafts.get('o', 'a')).toBe('سلام **دنیا**');
  expect(drafts.get('p', 'a')).toBe('');
  drafts.set('o', 'a', ' \n ');
  expect(drafts.get('o', 'a')).toBe('');
  expect(drafts.get('o', 'b')).toBe('other');
});

it('TRD 7.9: access loss forgets the drafts of the conversation or of the organization', () => {
  const drafts = createDraftStore();
  for (const [org, id] of [
    ['o', 'a'],
    ['o', 'b'],
    ['p', 'a'],
  ] as const)
    drafts.set(org, id, 'text');
  drafts.forget('o', 'a');
  expect([drafts.get('o', 'a'), drafts.get('o', 'b')]).toEqual(['', 'text']);
  drafts.forget('o');
  expect([drafts.get('o', 'b'), drafts.get('p', 'a')]).toEqual(['', 'text']);
  drafts.clear();
  expect(drafts.get('p', 'a')).toBe('');
});
