// e2e/support/chat-data.ts — deterministic data, in English and Persian (TRD 9.6)
import { ME_ID } from './people';
import type { FakeGroupMember } from './fake-groups';

export const OLIVIA = '00000000-0000-4000-8000-100000000001';
export const AHMED = '00000000-0000-4000-8000-100000000002'; // nickname احمد
export const SARA = '00000000-0000-4000-8000-100000000003';
export const INES = '00000000-0000-4000-8000-100000000005'; // LEFT in FakeMembers
export const DM_AHMED = '0193a2c4-0000-7000-8000-00000000c001';
export const DM_SARA = '0193a2c4-0000-7000-8000-00000000c002';
export const DM_INES = '0193a2c4-0000-7000-8000-00000000c003';
export const GROUP_RELEASE = '0193a2c4-0000-7000-8000-00000000c004'; // F6: Sara (creator), me, Ahmed

export interface FakeMessage {
  id: string;
  seq: number;
  kind: 'USER' | 'SYSTEM';
  senderId: string | null;
  clientMessageId: string | null;
  text: string | null;
  version: number;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  system: { type: string; actorId: string | null; userIds: string[]; name: string | null } | null;
}
export interface FakeConversation {
  id: string;
  kind: 'DIRECT' | 'GROUP';
  peerId: string | null;
  name: string | null;
  createdAt: string;
  messages: FakeMessage[]; // seq ASC, seq = index + 1
  myReadSeq: number; // read state is private: the fake keeps only mine
  /** F6: the group's member rows (backend TRD 7.2 conversation_member); undefined for DMs. */
  group?: FakeGroupMember[];
}

export const TEXTS = [
  'Welcome to the team!',
  'سلام! جلسه‌ی فردا ساعت ۱۰ صبح است.',
  'Kick-off at 10:00. Please bring the release checklist.',
  'خط اول به فارسی\nSecond line in English\nخط سوم',
  'Here is the query:\n```\nSELECT id, seq\nFROM chat.message;\n```',
  'This is a long message to test row heights. The virtual list must measure the real height of every row, so that messages never overlap when older messages are added on top. '.repeat(
    3,
  ),
  'Thanks! 🙏',
  'OK',
] as const;

/** UUID-shaped, unique per conversation number and seq. */
export const messageIdOf = (n: number, seq: number) =>
  `0193b000-0000-7000-8${String(n).padStart(3, '0')}-${seq.toString(16).padStart(12, '0')}`;

export function makeMessages(
  n: number,
  count: number,
  senders: readonly [string, string],
  start: string,
): FakeMessage[] {
  const base = Date.parse(start);
  return Array.from({ length: count }, (_, i) => {
    const seq = i + 1;
    return {
      id: messageIdOf(n, seq),
      seq,
      kind: 'USER',
      senderId: senders[seq % 2] ?? ME_ID,
      clientMessageId: `0193c000-0000-7000-8${String(n).padStart(3, '0')}-${seq.toString(16).padStart(12, '0')}`,
      text: TEXTS[seq % TEXTS.length] ?? 'OK',
      version: 1,
      createdAt: new Date(base + seq * 7 * 60_000).toISOString(),
      editedAt: null,
      deletedAt: null,
      system: null,
    };
  });
}

export function seedChats(): FakeConversation[] {
  const ahmed = makeMessages(1, 120, [ME_ID, AHMED], '2026-12-10T08:00:00Z');
  for (const m of ahmed.slice(-3)) m.senderId = AHMED; // the last three are Ahmed's and unread
  const lastAhmed = ahmed.at(-1);
  if (lastAhmed) lastAhmed.text = TEXTS[1];
  const sara = makeMessages(2, 60, [SARA, ME_ID], '2026-12-09T08:00:00Z');
  const lastSara = sara.at(-1);
  if (lastSara)
    Object.assign(lastSara, { senderId: ME_ID, version: 2, editedAt: lastSara.createdAt });
  const ines = makeMessages(3, 10, [ME_ID, INES], '2026-12-05T08:00:00Z');
  const lastInes = ines.at(-1);
  if (lastInes) Object.assign(lastInes, { text: null, version: 2, deletedAt: lastInes.createdAt });
  const dm = (
    id: string,
    peerId: string,
    messages: FakeMessage[],
    myReadSeq: number,
  ): FakeConversation => ({
    id,
    kind: 'DIRECT',
    peerId,
    name: null,
    createdAt: messages[0]?.createdAt ?? '2026-12-01T08:00:00Z',
    messages,
    myReadSeq,
  });
  return [
    dm(DM_AHMED, AHMED, ahmed, 117),
    dm(DM_SARA, SARA, sara, 60),
    dm(DM_INES, INES, ines, 10),
    releaseTeam(),
  ];
}

/**
 * F6: "Release team" (backend TRD 14.8 seeds one too): Sara created it with me, Ahmed and Olivia (seq 1), then removed
 * Olivia (seq 2), so only Sara can add her back (GRP-11). Three messages follow.
 */
function releaseTeam(): FakeConversation {
  const messages = makeMessages(4, 5, [SARA, ME_ID], '2026-12-11T08:00:00Z');
  const system = (seq: number, type: string, userIds: string[]) => {
    const m = messages[seq - 1];
    if (m)
      Object.assign(m, {
        kind: 'SYSTEM',
        senderId: null,
        clientMessageId: null,
        text: null,
        system: { type, actorId: SARA, userIds, name: null },
      });
  };
  system(1, 'groupCreated', [ME_ID, AHMED, OLIVIA]);
  system(2, 'memberRemoved', [OLIVIA]);
  const row = (userId: string, role: 'CREATOR' | 'MEMBER'): FakeGroupMember => ({
    userId,
    role,
    status: 'ACTIVE',
    endReason: null,
    joinedSeq: 1,
    joinedAt: '2026-12-11T08:07:00Z',
  });
  return {
    id: GROUP_RELEASE,
    kind: 'GROUP',
    peerId: null,
    name: 'Release team',
    createdAt: '2026-12-11T08:07:00Z',
    messages,
    myReadSeq: 2,
    group: [
      row(SARA, 'CREATOR'),
      row(ME_ID, 'MEMBER'),
      row(AHMED, 'MEMBER'),
      { ...row(OLIVIA, 'MEMBER'), status: 'ENDED', endReason: 'REMOVED_BY_CREATOR' },
    ],
  };
}
