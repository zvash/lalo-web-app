import { it, expect } from 'vitest';
import { checkOrgFields, toCreateBody, toUpdatePatch } from './org-form';
const org = { name: 'Acme', slug: 'acme', description: 'Original' };
it('ORG-01: toCreateBody normalizes like the server', () => {
  expect(toCreateBody({ name: ' Acme ', slug: ' ACME ', description: '  ' })).toEqual({
    ...org,
    description: null,
  });
});
it('ORG-01: checkOrgFields reports the server field and reason', () => {
  expect(checkOrgFields({ name: ' ', slug: 'a', description: '👍'.repeat(501) })).toEqual([
    { field: 'name', reason: 'NOT_BLANK' },
    { field: 'slug', reason: 'SIZE' },
    { field: 'description', reason: 'SIZE' },
  ]);
  expect(checkOrgFields({ name: '👍'.repeat(101) })).toEqual([{ field: 'name', reason: 'SIZE' }]);
  expect(checkOrgFields({ name: 'x\u2028y' })).toEqual([{ field: 'name', reason: 'PATTERN' }]);
});
it('ORG-02: toUpdatePatch sends only changed fields', () => {
  expect(toUpdatePatch(org, { ...org, name: ' New ', slug: 'NEW' }, true)).toEqual({
    name: 'New',
    slug: 'new',
  });
});
it('ORG-02: clearing the description sends an empty string', () => {
  expect(toUpdatePatch(org, { ...org, description: ' ' }, true)).toEqual({ description: '' });
});
it('ORG-02: a patch without slug rights never contains the short name', () => {
  expect(toUpdatePatch(org, { ...org, slug: 'new', name: 'New' }, false)).toEqual({ name: 'New' });
});
it('ORG-02: an unchanged form gives {}', () => {
  expect(toUpdatePatch(org, { ...org, name: ' Acme ' }, true)).toEqual({});
});
