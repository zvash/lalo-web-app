import { expect, it } from 'vitest';
import type { MessagePreview } from '@/shared/api';
import { previewLine } from './preview';

const system = (type: string): MessagePreview => ({
  id: 'm',
  seq: 1,
  kind: 'SYSTEM',
  senderId: null,
  version: 1,
  text: null,
  textTruncated: false,
  createdAt: '2026-12-08T10:00:00Z',
  editedAt: null,
  deletedAt: null,
  system: { type, actorId: null, userIds: [], name: null },
});

it.each([
  ['groupCreated', 'groupCreated'],
  ['membersAdded', 'membersAdded'],
  ['memberRemoved', 'memberRemoved'],
  ['memberLeft', 'memberLeft'],
  ['memberLeftOrganization', 'memberLeft'],
  ['creatorChanged', 'creatorChanged'],
  ['groupRenamed', 'groupRenamed'],
  ['somethingNew', 'unknown'],
  ['toString', 'unknown'],
])('GRP-12: a %s preview names nobody (%s)', (type, key) => {
  expect(previewLine(system(type), 'me')).toEqual({ kind: 'system', key });
});
