import { it, expect } from 'vitest';
import { parseLastOrg, serializeLastOrg } from './last-org';
const ids = {
  userId: '00000000-0000-4000-8000-100000000004',
  orgId: '0193a2c4-0000-7000-8000-00000000a001',
};
it('TRD 10.7: saves only two IDs', () => {
  const extra = { ...ids, name: 'Example' };
  expect(JSON.parse(serializeLastOrg(extra))).toEqual(ids);
  expect(parseLastOrg(serializeLastOrg(ids))).toEqual(ids);
});
it('TRD 10.7: ignores broken stored values', () => {
  for (const raw of [
    null,
    '{',
    'null',
    '{}',
    JSON.stringify({ ...ids, userId: 'bad' }),
    JSON.stringify({ ...ids, orgId: 'bad' }),
  ])
    expect(parseLastOrg(raw)).toBeNull();
});
