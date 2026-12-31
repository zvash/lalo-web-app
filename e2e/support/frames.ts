import { randomUUID } from 'node:crypto';
import type { FakeMessage } from './chat-data';

type Frame = Record<string, unknown>;
const now = () => new Date().toISOString();
const org = (type: string, workspaceId: string, data: Frame): Frame => ({
  type,
  eventId: randomUUID(),
  workspaceId,
  occurredAt: now(),
  data,
});
const connection = (type: string, data: Frame): Frame => ({
  type,
  eventId: randomUUID(),
  workspaceId: null,
  occurredAt: now(),
  data,
});

export const sessionReady = (workspaceIds: readonly string[]) =>
  connection('session.ready', { heartbeatIntervalMs: 25_000, workspaceIds });
export const serverShutdown = (reconnectAfterMs: number) =>
  connection('server.shutdown', { reconnectAfterMs });
export const sessionRevoked = () => connection('session.revoked', {});

/** A push of a message the fake server also stores: same id and seq, never the clientMessageId (TRD 7.7 rule 7). */
export function messageCreated(workspaceId: string, conversationId: string, m: FakeMessage): Frame {
  const message: Frame = {
    id: m.id,
    seq: m.seq,
    previousSeq: m.seq - 1,
    version: 1,
    kind: m.kind,
    senderId: m.senderId,
    text: m.text,
    createdAt: m.createdAt,
    editedAt: null,
    deletedAt: null,
  };
  if (m.kind === 'SYSTEM') message.system = m.system;
  return org('message.created', workspaceId, { conversationId, message });
}
export const messageUpdated = (workspaceId: string, conversationId: string, m: FakeMessage) =>
  org('message.updated', workspaceId, {
    conversationId,
    message: { id: m.id, seq: m.seq, version: m.version, text: m.text, editedAt: m.editedAt },
  });
export const messageDeleted = (workspaceId: string, conversationId: string, m: FakeMessage) =>
  org('message.deleted', workspaceId, {
    conversationId,
    message: { id: m.id, seq: m.seq, version: m.version, deletedAt: m.deletedAt },
  });
export const conversationRead = (
  workspaceId: string,
  conversationId: string,
  lastReadSeq: number,
) => org('conversation.read', workspaceId, { conversationId, lastReadSeq });
export const conversationCreated = (
  workspaceId: string,
  conversationId: string,
  memberIds: readonly [string, string],
) =>
  org('conversation.created', workspaceId, {
    conversationId,
    kind: 'DIRECT',
    creatorId: memberIds[0],
    memberIds,
    createdAt: now(),
  });
export const membershipRemoved = (workspaceId: string, reason: string | null) =>
  org('membership.removed', workspaceId, { reason });
/** The same frame again (a repeat after a listener retry, backend TRD 10.4). */
export const again = (frame: Frame): Frame => structuredClone(frame);

// F6: group frames (contracts/realtime/schemas, backend TRD 10.2–10.3)
export const conversationJoined = (
  workspaceId: string,
  conversationId: string,
  group: { name: string; creatorId: string; memberCount: number; seq: number },
) =>
  org('conversation.joined', workspaceId, {
    conversationId,
    kind: 'GROUP',
    ...group,
    joinedAt: now(),
  });
export const conversationLeft = (
  workspaceId: string,
  conversationId: string,
  reason: 'left' | 'removed' | 'leftWorkspace', // rtl-check-ignore: contract values
  seq: number,
) => org('conversation.left', workspaceId, { conversationId, reason, seq });
export const conversationUpdated = (
  workspaceId: string,
  conversationId: string,
  group: { name: string; creatorId: string | null; memberCount: number; seq: number },
) => org('conversation.updated', workspaceId, { conversationId, ...group });
