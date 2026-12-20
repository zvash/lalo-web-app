import { it, expect } from 'vitest';
import { normalizeNickname, checkNickname, checkNames, toNamesPatch } from './own-names';
it('ORG-18: normalizes one line and counts visible characters and code points', () => {
  expect(normalizeNickname(' e\u0301\tX\n ')).toBe('éX');
  for (const n of ['', 'احمد', '👩‍💻', '🙂'.repeat(100)]) expect(checkNickname(n)).toBeNull();
  for (const n of ['🙂', '🙂'.repeat(101)]) expect(checkNickname(n)).toBe('SIZE');
  expect(checkNickname('ab\u2028c')).toBe('PATTERN');
  expect(checkNickname('A\u200B')).toBe('VISIBLE');
});
it('ORG-17: sends changed fields only and reports both problems', () => {
  const old = { username: 'ali', nickname: 'Al' };
  expect(toNamesPatch(old, { username: ' ALI ', nickname: '  ' })).toEqual({ nickname: '' });
  expect(toNamesPatch({ ...old, nickname: null }, { username: 'ali', nickname: '' })).toEqual({});
  expect(checkNames({ username: 'a', nickname: 'a\u200b' })).toEqual([
    { field: 'username', reason: 'SIZE' },
    { field: 'nickname', reason: 'VISIBLE' },
  ]);
});
