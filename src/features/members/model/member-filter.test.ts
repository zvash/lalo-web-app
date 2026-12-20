import { it, expect } from 'vitest';
import { statusChoice, memberFilter } from './member-filter';
it('ORG-07: Members omit status and managers default to Active', () => {
  expect(memberFilter(statusChoice('LEFT', false))).toEqual({});
  expect(memberFilter(statusChoice('unknown', true))).toEqual({ status: 'ACTIVE' });
  expect(memberFilter(statusChoice('ALL', true))).toEqual({});
});
