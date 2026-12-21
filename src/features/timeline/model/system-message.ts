import type { Message, SystemEvent } from '@/shared/api';

/**
 * F6 (GRP-12, backend TRD 7.2 and 9.3): what a SYSTEM message says, as data. The row turns it into an English
 * sentence with <Trans> (ui/SystemMessageRow.tsx). Pure, so every type and edge case has a unit test.
 *
 * - `key` is the catalog key under `system.*` (en.json).
 * - `actorId` is the first name of the sentence (the person who did it), `personId` the person it happened to,
 *   `peopleIds` a list of people (membersAdded), `name` the new group name (groupRenamed).
 * - An unknown type, or a known type without the people it needs, becomes the generic row (Clients must accept new
 *   values, backend TRD 9.3).
 */
export type SystemKey =
  | 'groupCreated'
  | 'membersAdded'
  | 'memberRemoved'
  | 'memberLeft'
  | 'memberLeftOrganization'
  | 'memberLeftOrganizationYou'
  | 'creatorChanged'
  | 'creatorChangedYou'
  | 'groupRenamed'
  | 'unknown';

export interface SystemSentence {
  readonly key: SystemKey;
  readonly actorId: string | null;
  readonly personId: string | null;
  readonly peopleIds: readonly string[];
  readonly name: string | null;
}

const UNKNOWN: SystemSentence = {
  key: 'unknown',
  actorId: null,
  personId: null,
  peopleIds: [],
  name: null,
};
const sentence = (key: SystemKey, parts: Partial<SystemSentence> = {}): SystemSentence => ({
  ...UNKNOWN,
  key,
  ...parts,
});
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase(); // TRD 7.10

export function systemSentence(event: SystemEvent, meId: string): SystemSentence {
  const { actorId } = event;
  const subject = event.userIds[0] ?? null;
  switch (event.type) {
    case 'groupCreated':
      return sentence('groupCreated', { actorId });
    case 'membersAdded':
      return event.userIds.length === 0
        ? UNKNOWN
        : sentence('membersAdded', { actorId, peopleIds: event.userIds });
    case 'memberRemoved':
      return subject === null ? UNKNOWN : sentence('memberRemoved', { actorId, personId: subject });
    case 'memberLeft': {
      const person = subject ?? actorId; // the departing person is actor and subject (backend TRD 7.2)
      return person === null ? UNKNOWN : sentence('memberLeft', { personId: person });
    }
    case 'memberLeftOrganization':
      if (subject === null) return UNKNOWN;
      return same(subject, meId)
        ? sentence('memberLeftOrganizationYou')
        : sentence('memberLeftOrganization', { personId: subject });
    case 'creatorChanged':
      if (subject === null) return UNKNOWN;
      return same(subject, meId)
        ? sentence('creatorChangedYou')
        : sentence('creatorChanged', { personId: subject });
    case 'groupRenamed':
      return event.name === null
        ? UNKNOWN
        : sentence('groupRenamed', { actorId, name: event.name });
    default:
      return UNKNOWN;
  }
}

/** True when the signed-in person did it: the live region stays quiet for my own changes (Q19). */
export function isMySystemChange(event: SystemEvent, meId: string): boolean {
  return event.actorId !== null && same(event.actorId, meId);
}

/** Every person a message names: its sender, or the actor and the subjects of a SYSTEM message (backend TRD 9.2). */
export function personIdsOf(message: Pick<Message, 'senderId' | 'system'>): readonly string[] {
  const ids = [
    message.senderId,
    message.system?.actorId ?? null,
    ...(message.system?.userIds ?? []),
  ];
  return [...new Set(ids.filter((id): id is string => id !== null).map((id) => id.toLowerCase()))];
}

/** A new or departed member changes the member list; a rename does not (TRD 7.4, F6 Step 8.1). */
const MEMBERSHIP_TYPES = new Set([
  'groupCreated',
  'membersAdded',
  'memberRemoved',
  'memberLeft',
  'memberLeftOrganization',
  'creatorChanged',
]);
export function changesMembers(event: SystemEvent): boolean {
  return MEMBERSHIP_TYPES.has(event.type);
}
