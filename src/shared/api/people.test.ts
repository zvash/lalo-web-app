import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { mergePeople, writePeople, peopleQuery, markRemoved, personOfMember } from './people';
import { queryKeys } from './query-keys';
const person = { userId: 'AB', nickname: null, username: 'ali', status: 'ACTIVE' };
it('ORG-19: newest names win by lowercase ID without replacing unchanged people', () => {
  const old = mergePeople({}, [person, { ...person, userId: 'C' }]);
  expect(mergePeople(old, [person])).toBe(old);
  const next = mergePeople(old, [{ ...person, userId: 'ab', nickname: 'Al' }]);
  expect(next.ab?.nickname).toBe('Al');
  expect(next.c).toBe(old.c);
});
it('TRD 7.4: invalidation preserves people and removal keeps their names', async () => {
  const client = new QueryClient();
  writePeople(client, 'o', [person]);
  await client.invalidateQueries({ queryKey: queryKeys.org('o') });
  expect((await client.query(peopleQuery('o'))).ab?.username).toBe('ali');
  markRemoved(client, 'o', 'AB');
  expect((await client.query(peopleQuery('o'))).ab).toMatchObject({
    username: 'ali',
    status: 'REMOVED',
  });
  expect(
    personOfMember({
      ...person,
      details: {
        role: 'MEMBER',
        status: 'LEFT',
        email: 'a@example.org',
        joinedAt: '2026-01-01',
        endedAt: null,
      },
    }).status,
  ).toBe('REMOVED');
});
