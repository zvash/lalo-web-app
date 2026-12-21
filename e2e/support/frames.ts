import { randomUUID } from 'node:crypto';
import type { FakeMessage } from './chat-data';

type Frame = Record<string, unknown>;
const now = () => new Date().toISOString();
const org = (type: string, orgId: string, data: Frame): Frame => ({
  type,
  eventId: randomUUID(),
  orgId,
  occurredAt: now(),
  data,
});
const connection = (type: string, data: Frame): Frame => ({
  type,
  eventId: randomUUID(),
  orgId: null,
  occurredAt: now(),
  data,
});

export const sessionReady = (organizationIds: readonly string[]) =>
  connection('session.ready', { heartbeatIntervalMs: 25_000, organizationIds });
export const serverShutdown = (reconnectAfterMs: number) =>
  connection('server.shutdown', { reconnectAfterMs });
export const sessionRevoked = () => connection('session.revoked', {});

/** A push of a message the fake server also stores: same id and seq, never the clientMessageId (TRD 7.7 rule 7). */
export function messageCreated(orgId: string, conversationId: string, m: FakeMessage): Frame {
  const message: Frame = {
    id: m.id,
    seq: m.seq,
    version: 1,
    kind: m.kind,
    senderId: m.senderId,
    text: m.text,
    createdAt: m.createdAt,
    editedAt: null,
    deletedAt: null,
  };
  if (m.kind === 'SYSTEM') message.system = m.system;
  return org('message.created', orgId, { conversationId, message });
}
export const messageUpdated = (orgId: string, conversationId: string, m: FakeMessage) =>
  org('message.updated', orgId, {
    conversationId,
    message: { id: m.id, seq: m.seq, version: m.version, text: m.text, editedAt: m.editedAt },
  });
export const messageDeleted = (orgId: string, conversationId: string, m: FakeMessage) =>
  org('message.deleted', orgId, {
    conversationId,
    message: { id: m.id, seq: m.seq, version: m.version, deletedAt: m.deletedAt },
  });
export const conversationRead = (orgId: string, conversationId: string, lastReadSeq: number) =>
  org('conversation.read', orgId, { conversationId, lastReadSeq });
export const conversationCreated = (
  orgId: string,
  conversationId: string,
  memberIds: readonly [string, string],
) =>
  org('conversation.created', orgId, {
    conversationId,
    kind: 'DIRECT',
    creatorId: memberIds[0],
    memberIds,
    createdAt: now(),
  });
export const membershipRemoved = (orgId: string, reason: string | null) =>
  org('membership.removed', orgId, { reason });
/** The same frame again (a repeat after a listener retry, backend TRD 10.4). */
export const again = (frame: Frame): Frame => structuredClone(frame);

// F6: group frames (contracts/realtime/schemas, backend TRD 10.2–10.3)
export const conversationJoined = (
  orgId: string,
  conversationId: string,
  group: { name: string; creatorId: string; memberCount: number; seq: number },
) =>
  org('conversation.joined', orgId, {
    conversationId,
    kind: 'GROUP',
    ...group,
    joinedAt: now(),
  });
export const conversationLeft = (
  orgId: string,
  conversationId: string,
  reason: 'left' | 'removed' | 'leftOrganization', // rtl-check-ignore: contract values
  seq: number,
) => org('conversation.left', orgId, { conversationId, reason, seq });
export const conversationUpdated = (
  orgId: string,
  conversationId: string,
  group: { name: string; creatorId: string | null; memberCount: number; seq: number },
) => org('conversation.updated', orgId, { conversationId, ...group });
