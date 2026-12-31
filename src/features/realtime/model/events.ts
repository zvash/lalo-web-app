import * as z from 'zod/mini';
import type { Message, MessageDeletion, MessageEdit } from '@/shared/api';

/**
 * Real-time frames (contracts/realtime/schemas, backend TRD 10.2) as zod/mini schemas (FE-ADR-015).
 *
 * Every frame is untrusted input: the app checks it here, once, before any reducer sees it.
 * The rules mirror the JSON Schemas, with the differences that section 4.6 of the F5 plan lists (Q15):
 * - sequence numbers must be safe integers (FE-ADR-010): 2^53 and above fail here, Ajv accepts them;
 * - unknown fields are ignored (z.object strips them), also inside SYSTEM messages;
 * - "must not have this field" rules (`not: { required: [...] }`) are not repeated: the reducers never read those fields;
 * - `system.type` accepts any text, as the REST contract asks ("Clients must accept new values").
 */
const id = z.guid(); // like Ajv's "uuid" format: 8-4-4-4-12 hex digits
const instant = z.iso.datetime({ offset: true }); // RFC 3339, like Ajv's "date-time"; the server sends UTC
const seq = z.int().check(z.minimum(1)); // z.int(): safe integers only
const readSeq = z.int().check(z.minimum(0));
const integer = (min: number) => z.number().check(z.refine(Number.isInteger), z.minimum(min));
const text = z.string().check(z.minLength(1));
const uniqueIds = z
  .array(id)
  .check(z.refine((ids) => new Set(ids).size === ids.length, 'IDs must be unique'));

const workspaceEvent = { eventId: id, workspaceId: id, occurredAt: instant };
const connectionEvent = { eventId: id, workspaceId: z.null(), occurredAt: instant };

// ---- connection events (workspaceId is null) ----
export const sessionReadySchema = z.object({
  type: z.literal('session.ready'),
  ...connectionEvent,
  data: z.object({
    heartbeatIntervalMs: integer(1), // only informative for browsers (Q10)
    workspaceIds: uniqueIds,
  }),
});
export const sessionRevokedSchema = z.object({
  type: z.literal('session.revoked'),
  ...connectionEvent,
  data: z.object({}),
});
export const serverShutdownSchema = z.object({
  type: z.literal('server.shutdown'),
  ...connectionEvent,
  data: z.object({ reconnectAfterMs: z.int().check(z.minimum(0), z.maximum(5_000)) }),
});

// ---- message events ----
const userMessage = z.object({
  id,
  seq,
  previousSeq: readSeq,
  version: z.literal(1),
  kind: z.literal('USER'),
  senderId: id,
  text,
  createdAt: instant,
  editedAt: z.null(),
  deletedAt: z.null(),
});
const systemEvent = z
  .object({
    type: z.string().check(z.minLength(1)),
    actorId: z.nullable(id),
    userIds: uniqueIds,
    name: z.nullable(text),
  })
  .check(
    z.refine((s) => (s.type === 'groupRenamed') === (s.name !== null), 'name only for a rename'),
  );
const systemMessage = z.object({
  id,
  seq,
  previousSeq: readSeq,
  version: z.literal(1),
  kind: z.literal('SYSTEM'),
  senderId: z.null(),
  text: z.null(),
  system: systemEvent,
  createdAt: instant,
  editedAt: z.null(),
  deletedAt: z.null(),
});
export const messageCreatedSchema = z.object({
  type: z.literal('message.created'),
  ...workspaceEvent,
  data: z.object({
    conversationId: id,
    message: z.discriminatedUnion('kind', [userMessage, systemMessage]),
  }),
});
export const messageUpdatedSchema = z.object({
  type: z.literal('message.updated'),
  ...workspaceEvent,
  data: z.object({
    conversationId: id,
    message: z.object({
      id,
      seq,
      version: z.int().check(z.minimum(2)),
      text,
      editedAt: instant,
    }),
  }),
});
export const messageDeletedSchema = z.object({
  type: z.literal('message.deleted'),
  ...workspaceEvent,
  data: z.object({
    conversationId: id,
    message: z.object({ id, seq, version: z.int().check(z.minimum(2)), deletedAt: instant }),
  }),
});

// ---- conversation and membership events ----
export const conversationCreatedSchema = z.object({
  type: z.literal('conversation.created'),
  ...workspaceEvent,
  data: z.discriminatedUnion('kind', [
    z.object({
      conversationId: id,
      kind: z.literal('DIRECT'),
      creatorId: id,
      memberIds: uniqueIds.check(z.minLength(2), z.maxLength(2)),
      createdAt: instant,
    }),
    z.object({
      conversationId: id,
      kind: z.literal('GROUP'),
      creatorId: id,
      memberIds: uniqueIds.check(z.minLength(2)),
      createdAt: instant,
      name: text,
    }),
  ]),
});
export const conversationJoinedSchema = z.object({
  type: z.literal('conversation.joined'),
  ...workspaceEvent,
  data: z.object({
    conversationId: id,
    kind: z.literal('GROUP'),
    name: text,
    creatorId: id,
    memberCount: z.int().check(z.minimum(1)),
    seq,
    joinedAt: instant,
  }),
});
export const conversationLeftSchema = z.object({
  type: z.literal('conversation.left'),
  ...workspaceEvent,
  data: z.object({
    conversationId: id,
    reason: z.enum(['left', 'removed', 'leftWorkspace']), // rtl-check-ignore: contract value
    seq,
  }),
});
export const conversationUpdatedSchema = z.object({
  type: z.literal('conversation.updated'),
  ...workspaceEvent,
  data: z
    .object({
      conversationId: id,
      name: text,
      creatorId: z.nullable(id),
      memberCount: z.int().check(z.minimum(0)),
      seq,
    })
    .check(
      z.refine((d) => (d.memberCount === 0) === (d.creatorId === null), 'creator only while open'),
    ),
});
export const conversationReadSchema = z.object({
  type: z.literal('conversation.read'),
  ...workspaceEvent,
  data: z.object({ conversationId: id, lastReadSeq: readSeq }),
});
export const membershipRemovedSchema = z.object({
  type: z.literal('membership.removed'),
  ...workspaceEvent,
  data: z.object({ reason: z.nullable(z.enum(['left', 'removed', 'accountDeleted'])) }), // rtl-check-ignore: contract value
});

/** One schema per type; the contract test checks that every file in contracts/realtime/schemas has one. */
export const eventSchemas = {
  'session.ready': sessionReadySchema,
  'session.revoked': sessionRevokedSchema,
  'server.shutdown': serverShutdownSchema,
  'message.created': messageCreatedSchema,
  'message.updated': messageUpdatedSchema,
  'message.deleted': messageDeletedSchema,
  'conversation.created': conversationCreatedSchema,
  'conversation.joined': conversationJoinedSchema,
  'conversation.left': conversationLeftSchema,
  'conversation.updated': conversationUpdatedSchema,
  'conversation.read': conversationReadSchema,
  'membership.removed': membershipRemovedSchema,
} as const;
export type EventType = keyof typeof eventSchemas;

const anyEvent = z.discriminatedUnion('type', [
  sessionReadySchema,
  sessionRevokedSchema,
  serverShutdownSchema,
  messageCreatedSchema,
  messageUpdatedSchema,
  messageDeletedSchema,
  conversationCreatedSchema,
  conversationJoinedSchema,
  conversationLeftSchema,
  conversationUpdatedSchema,
  conversationReadSchema,
  membershipRemovedSchema,
]);
export type RealtimeEvent = z.infer<typeof anyEvent>;
export type ConnectionEvent = Extract<
  RealtimeEvent,
  { type: 'session.ready' | 'session.revoked' | 'server.shutdown' }
>;
/** Events of one workspace: the intake dedupes, buffers and dispatches these. */
export type WorkspaceEvent = Exclude<RealtimeEvent, ConnectionEvent>;
export const isWorkspaceEvent = (event: RealtimeEvent): event is WorkspaceEvent =>
  event.type !== 'session.ready' &&
  event.type !== 'session.revoked' &&
  event.type !== 'server.shutdown';
export type SessionReady = z.infer<typeof sessionReadySchema>['data'];
export type MessageCreated = z.infer<typeof messageCreatedSchema>;

export type ParsedFrame =
  | { readonly kind: 'event'; readonly event: RealtimeEvent }
  /** A well-formed envelope with a type this app does not know: ignore it (TRD 7.8.6). */
  | { readonly kind: 'unknown'; readonly type: string }
  /** Not JSON, a broken envelope or a broken payload: drop it. The IDs help the caller reload over REST. */
  | {
      readonly kind: 'invalid';
      readonly type: string | null;
      readonly workspaceId: string | null;
      readonly conversationId: string | null;
    };

const head = z.object({ type: z.string(), workspaceId: z.optional(z.nullable(z.string())) });
const conversationHead = z.object({ data: z.object({ conversationId: id }) });
const isEventType = (type: string): type is EventType => Object.hasOwn(eventSchemas, type);

/** JSON.parse, then the envelope, then the schema of the type. Never throws. */
export function parseFrame(raw: unknown): ParsedFrame {
  if (typeof raw !== 'string') return invalid(null, null, null); // binary frames are not part of the protocol
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return invalid(null, null, null);
  }
  const top = head.safeParse(json);
  if (!top.success) return invalid(null, null, null);
  const { type } = top.data;
  if (!isEventType(type)) return { kind: 'unknown', type };
  const result = anyEvent.safeParse(json);
  if (result.success) return { kind: 'event', event: result.data };
  const workspaceId = id.safeParse(top.data.workspaceId);
  const conversation = conversationHead.safeParse(json);
  return invalid(
    type,
    workspaceId.success ? workspaceId.data : null,
    conversation.success ? conversation.data.data.conversationId : null,
  );
}
function invalid(
  type: string | null,
  workspaceId: string | null,
  conversationId: string | null,
): ParsedFrame {
  return { kind: 'invalid', type, workspaceId, conversationId };
}

/** The REST shape of a pushed message (TRD 7.7 rule 7): a push never carries a clientMessageId. */
export function messageOf(event: MessageCreated): Message {
  const m = event.data.message;
  return m.kind === 'USER'
    ? { ...m, clientMessageId: null, system: null }
    : { ...m, clientMessageId: null };
}
export const editOf = (event: z.infer<typeof messageUpdatedSchema>): MessageEdit =>
  event.data.message;
export const deletionOf = (event: z.infer<typeof messageDeletedSchema>): MessageDeletion =>
  event.data.message;
