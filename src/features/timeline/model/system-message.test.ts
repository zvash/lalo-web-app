import { describe, expect, it } from 'vitest';
import type { SystemEvent } from '@/shared/api';
import { changesMembers, isMySystemChange, personIdsOf, systemSentence } from './system-message';

const ME = '00000000-0000-4000-8000-000000000004';
const SARA = '00000000-0000-4000-8000-000000000003';
const AHMED = '00000000-0000-4000-8000-000000000002';
const event = (type: string, parts: Partial<SystemEvent> = {}): SystemEvent => ({
  type,
  actorId: SARA,
  userIds: [],
  name: null,
  ...parts,
});

describe('GRP-12: system sentences', () => {
  it('GRP-12: groupCreated names the creator', () => {
    expect(systemSentence(event('groupCreated', { userIds: [AHMED] }), ME)).toMatchObject({
      key: 'groupCreated',
      actorId: SARA,
    });
  });
  it('GRP-12: membersAdded names the actor and every added person', () => {
    expect(systemSentence(event('membersAdded', { userIds: [AHMED, ME] }), ME)).toMatchObject({
      key: 'membersAdded',
      actorId: SARA,
      peopleIds: [AHMED, ME],
    });
  });
  it('GRP-12: memberRemoved names the creator and the removed person', () => {
    expect(systemSentence(event('memberRemoved', { userIds: [AHMED] }), ME)).toMatchObject({
      key: 'memberRemoved',
      actorId: SARA,
      personId: AHMED,
    });
  });
  it('GRP-12: memberLeft names the departing person (actor and subject)', () => {
    const left = event('memberLeft', { actorId: AHMED, userIds: [AHMED] });
    expect(systemSentence(left, ME)).toMatchObject({ key: 'memberLeft', personId: AHMED });
  });
  it('GRP-14: memberLeftOrganization has no actor; "You" when it is me', () => {
    const exit = (id: string) => event('memberLeftOrganization', { actorId: null, userIds: [id] });
    expect(systemSentence(exit(AHMED), ME)).toMatchObject({
      key: 'memberLeftOrganization',
      personId: AHMED,
    });
    expect(systemSentence(exit(ME.toUpperCase()), ME).key).toBe('memberLeftOrganizationYou');
  });
  it('GRP-10: creatorChanged names the new creator; "You are now …" when it is me', () => {
    const handover = (id: string) => event('creatorChanged', { actorId: null, userIds: [id] });
    expect(systemSentence(handover(AHMED), ME)).toMatchObject({
      key: 'creatorChanged',
      personId: AHMED,
    });
    expect(systemSentence(handover(ME), ME).key).toBe('creatorChangedYou');
  });
  it('GRP-19: groupRenamed carries the new name', () => {
    expect(systemSentence(event('groupRenamed', { name: 'تیم انتشار 🚀' }), ME)).toMatchObject({
      key: 'groupRenamed',
      actorId: SARA,
      name: 'تیم انتشار 🚀',
    });
  });
  it('GRP-12: an unknown type, or a known type without its people, is the generic row', () => {
    expect(systemSentence(event('groupArchived'), ME).key).toBe('unknown');
    expect(systemSentence(event('membersAdded'), ME).key).toBe('unknown');
    expect(systemSentence(event('memberRemoved'), ME).key).toBe('unknown');
    expect(systemSentence(event('groupRenamed'), ME).key).toBe('unknown');
    expect(systemSentence(event('memberLeft', { actorId: null }), ME).key).toBe('unknown');
  });
});

it('GRP-12: my own change is not announced; a change without an actor is', () => {
  expect(isMySystemChange(event('membersAdded', { actorId: ME }), ME)).toBe(true);
  expect(isMySystemChange(event('creatorChanged', { actorId: null }), ME)).toBe(false);
});

it('GRP-12: personIdsOf lists the sender or the actor and subjects once, in lowercase', () => {
  expect(personIdsOf({ senderId: SARA, system: null })).toEqual([SARA]);
  expect(
    personIdsOf({
      senderId: null,
      system: event('membersAdded', { userIds: [AHMED.toUpperCase(), SARA] }),
    }),
  ).toEqual([SARA, AHMED]);
});

it('GRP-15: membership messages change the member list, a rename does not', () => {
  expect(changesMembers(event('membersAdded'))).toBe(true);
  expect(changesMembers(event('creatorChanged'))).toBe(true);
  expect(changesMembers(event('groupRenamed'))).toBe(false);
  expect(changesMembers(event('somethingNew'))).toBe(false);
});
