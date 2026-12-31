// Sample frames for the contract test and the unit tests (backend TRD 10.2 example values).
export const ORG = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c00';
export const CONVERSATION = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c01';
export const MESSAGE = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c02';
export const SENDER = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c03';
export const PEER = '0193a2c4-7c1e-7b55-9f1a-2a1f4d1e9c04';
const AT = '2026-12-08T09:30:00.120456Z'; // microseconds, as the backend sends them

let counter = 0;
/** A fresh name-based-looking UUIDv8 per call (the backend hashes type and key, TRD 10.2). */
export const eventId = () =>
  `98284011-e2fc-8e33-86f1-${(++counter).toString(16).padStart(12, '0')}`;

type Json = Record<string, unknown>;
const org = (type: string, data: Json): Json => ({
  type,
  eventId: eventId(),
  workspaceId: ORG,
  occurredAt: AT,
  data,
});
const connection = (type: string, data: Json): Json => ({
  type,
  eventId: eventId(),
  workspaceId: null,
  occurredAt: AT,
  data,
});

export const sessionReady = (workspaceIds: string[] = [ORG]) =>
  connection('session.ready', { heartbeatIntervalMs: 25_000, workspaceIds });
export const sessionRevoked = () => connection('session.revoked', {});
export const serverShutdown = (reconnectAfterMs = 1_500) =>
  connection('server.shutdown', { reconnectAfterMs });

export const userMessage = (seq: number, over: Json = {}): Json => ({
  id: `${MESSAGE.slice(0, 24)}${seq.toString(16).padStart(12, '0')}`,
  seq,
  previousSeq: seq - 1,
  version: 1,
  kind: 'USER',
  senderId: SENDER,
  text: seq % 2 === 0 ? 'Hello' : 'سلام',
  createdAt: AT,
  editedAt: null,
  deletedAt: null,
  ...over,
});
export const messageCreated = (seq: number, over: Json = {}, conversationId = CONVERSATION) =>
  org('message.created', { conversationId, message: userMessage(seq, over) });
export const systemMessageCreated = (seq: number, system: Json) =>
  org('message.created', {
    conversationId: CONVERSATION,
    message: {
      id: userMessage(seq).id,
      seq,
      previousSeq: seq - 1,
      version: 1,
      kind: 'SYSTEM',
      senderId: null,
      text: null,
      system,
      createdAt: AT,
      editedAt: null,
      deletedAt: null,
    },
  });
export const messageUpdated = (seq: number, version = 2, text = 'Hello (edited)') =>
  org('message.updated', {
    conversationId: CONVERSATION,
    message: { id: userMessage(seq).id, seq, version, text, editedAt: AT },
  });
export const messageDeleted = (seq: number, version = 2) =>
  org('message.deleted', {
    conversationId: CONVERSATION,
    message: { id: userMessage(seq).id, seq, version, deletedAt: AT },
  });
export const conversationRead = (lastReadSeq: number, conversationId = CONVERSATION) =>
  org('conversation.read', { conversationId, lastReadSeq });
export const conversationCreatedDirect = (conversationId = CONVERSATION) =>
  org('conversation.created', {
    conversationId,
    kind: 'DIRECT',
    creatorId: SENDER,
    memberIds: [SENDER, PEER],
    createdAt: AT,
  });
export const conversationCreatedGroup = () =>
  org('conversation.created', {
    conversationId: CONVERSATION,
    kind: 'GROUP',
    creatorId: SENDER,
    memberIds: [SENDER, PEER],
    createdAt: AT,
    name: 'Release team',
  });
export const conversationJoined = () =>
  org('conversation.joined', {
    conversationId: CONVERSATION,
    kind: 'GROUP',
    name: 'گروه طراحی',
    creatorId: SENDER,
    memberCount: 3,
    seq: 7,
    joinedAt: AT,
  });
export const conversationLeft = (reason = 'removed') =>
  org('conversation.left', { conversationId: CONVERSATION, reason, seq: 9 });
export const conversationUpdated = (memberCount = 3, creatorId: string | null = SENDER) =>
  org('conversation.updated', {
    conversationId: CONVERSATION,
    name: 'Release team',
    creatorId,
    memberCount,
    seq: 10,
  });
export const membershipRemoved = (reason: string | null = 'removed') =>
  org('membership.removed', { reason });

/** Valid for both validators. Every schema file needs at least one entry (the test checks it). */
export const validFrames: readonly (readonly [string, Json])[] = [
  ['session.ready', sessionReady()],
  ['session.ready without organizations', sessionReady([])],
  ['session.revoked', sessionRevoked()],
  ['server.shutdown', serverShutdown(0)],
  ['server.shutdown at 5 s', serverShutdown(5_000)],
  ['message.created USER', messageCreated(42)],
  ['message.created USER, Persian text', messageCreated(43)],
  ['message.created with an unknown extra field', messageCreated(44, { reactions: [] })],
  [
    'message.created SYSTEM groupRenamed',
    systemMessageCreated(8, {
      type: 'groupRenamed',
      actorId: SENDER,
      userIds: [],
      name: 'New name',
    }),
  ],
  [
    'message.created SYSTEM memberLeftWorkspace',
    systemMessageCreated(9, {
      type: 'memberLeftWorkspace',
      actorId: null,
      userIds: [PEER],
      name: null,
    }),
  ],
  ['message.updated', messageUpdated(42)],
  ['message.deleted', messageDeleted(42, 3)],
  ['conversation.created DIRECT', conversationCreatedDirect()],
  ['conversation.created GROUP', conversationCreatedGroup()],
  ['conversation.joined', conversationJoined()],
  ['conversation.left', conversationLeft('leftWorkspace')],
  ['conversation.updated', conversationUpdated()],
  ['conversation.updated closed group', conversationUpdated(0, null)],
  ['conversation.read', conversationRead(0)],
  ['membership.removed', membershipRemoved('left')], // rtl-check-ignore: contract value
  ['membership.removed with an unknown cause', membershipRemoved(null)],
];

const isJson = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
function edit(
  frame: Json,
  path: readonly string[],
  change: (node: Json, key: string) => void,
): Json {
  const copy = structuredClone(frame);
  let node = copy;
  for (const key of path.slice(0, -1)) {
    const next = node[key];
    if (!isJson(next)) throw new Error(`No object at ${key}`);
    node = next;
  }
  change(node, path.at(-1) ?? '');
  return copy;
}
const without = (frame: Json, ...path: string[]) =>
  edit(frame, path, (node, key) => {
    Reflect.deleteProperty(node, key);
  });
const withValue = (frame: Json, path: string[], value: unknown) =>
  edit(frame, path, (node, key) => {
    node[key] = value;
  });

/** Invalid for both validators. */
export const invalidFrames: readonly (readonly [string, Json])[] = [
  ['no eventId', without(messageCreated(42), 'eventId')],
  ['eventId is not a UUID', withValue(messageCreated(42), ['eventId'], 'abc')],
  ['workspaceId missing on an organization event', without(conversationRead(3), 'workspaceId')],
  ['workspaceId on a connection event', withValue(sessionReady(), ['workspaceId'], ORG)],
  ['occurredAt is not a time', withValue(messageCreated(42), ['occurredAt'], 'yesterday')],
  ['negative previousSeq', withValue(messageCreated(42), ['data', 'message', 'previousSeq'], -1)],
  ['seq 0', withValue(messageCreated(42), ['data', 'message', 'seq'], 0)],
  ['seq as text', withValue(messageCreated(42), ['data', 'message', 'seq'], '42')],
  ['created with version 2', withValue(messageCreated(42), ['data', 'message', 'version'], 2)],
  ['created with empty text', withValue(messageCreated(42), ['data', 'message', 'text'], '')],
  ['created USER without senderId', without(messageCreated(42), 'data', 'message', 'senderId')],
  ['updated with version 1', messageUpdated(42, 1)],
  ['deleted without deletedAt', without(messageDeleted(42), 'data', 'message', 'deletedAt')],
  ['read below 0', conversationRead(-1)],
  ['reconnectAfterMs above 5 s', serverShutdown(5_001)],
  [
    'DIRECT with three members',
    withValue(conversationCreatedDirect(), ['data', 'memberIds'], [SENDER, PEER, ORG]),
  ],
  [
    'memberIds repeated',
    withValue(conversationCreatedDirect(), ['data', 'memberIds'], [SENDER, SENDER]),
  ],
  ['conversation.left with an unknown reason', conversationLeft('kicked')],
  ['updated: open group without creator', conversationUpdated(2, null)],
  ['removed with an unknown reason', membershipRemoved('banned')],
  [
    'SYSTEM rename without a name',
    systemMessageCreated(8, { type: 'groupRenamed', actorId: SENDER, userIds: [], name: null }),
  ],
];

/**
 * Intended differences (plan section 4.6, Q15). `ajv` and `zod` give the expected result of each validator.
 * F5 accepts these on purpose (forward compatible), or rejects them on purpose (FE-ADR-010).
 */
export const knownDifferences: readonly {
  readonly name: string;
  readonly frame: Json;
  readonly ajv: boolean;
  readonly zod: boolean;
}[] = [
  {
    name: 'seq above 2^53 - 1 (FE-ADR-010: unsafe in JavaScript)',
    frame: withValue(messageCreated(42), ['data', 'message', 'seq'], 2 ** 53),
    ajv: true,
    zod: false,
  },
  {
    name: 'clientMessageId on a push (the schema forbids it; the app ignores it)',
    frame: withValue(messageCreated(42), ['data', 'message', 'clientMessageId'], MESSAGE),
    ajv: false,
    zod: true,
  },
  {
    name: 'text on a deletion (the schema forbids it; the app never reads it)',
    frame: withValue(messageDeleted(42), ['data', 'message', 'text'], 'secret'),
    ajv: false,
    zod: true,
  },
  {
    name: 'an extra field in a SYSTEM message (additionalProperties: false)',
    frame: withValue(
      systemMessageCreated(9, { type: 'memberLeft', actorId: PEER, userIds: [], name: null }),
      ['data', 'message', 'extra'],
      1,
    ),
    ajv: false,
    zod: true,
  },
  {
    name: 'a new SYSTEM type (REST: "Clients must accept new values")',
    frame: systemMessageCreated(9, {
      type: 'groupArchived',
      actorId: SENDER,
      userIds: [],
      name: null,
    }),
    ajv: false,
    zod: true,
  },
];
