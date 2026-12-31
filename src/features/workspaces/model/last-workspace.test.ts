import { it, expect } from 'vitest';
import { parseLastWorkspace, serializeLastWorkspace } from './last-workspace';
const ids = {
  userId: '00000000-0000-4000-8000-100000000004',
  workspaceId: '0193a2c4-0000-7000-8000-00000000a001',
};
it('TRD 10.7: saves only two IDs', () => {
  const extra = { ...ids, name: 'Example' };
  expect(JSON.parse(serializeLastWorkspace(extra))).toEqual(ids);
  expect(parseLastWorkspace(serializeLastWorkspace(ids))).toEqual(ids);
});
it('TRD 10.7: ignores broken stored values', () => {
  for (const raw of [
    null,
    '{',
    'null',
    '{}',
    JSON.stringify({ ...ids, userId: 'bad' }),
    JSON.stringify({ ...ids, workspaceId: 'bad' }),
  ])
    expect(parseLastWorkspace(raw)).toBeNull();
});
