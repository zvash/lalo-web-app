import { describe, expect, it } from 'vitest';
import { messageOf, parseFrame } from './events';
import {
  CONVERSATION,
  ORG,
  messageCreated,
  systemMessageCreated,
  userMessage,
} from './frames.test-data';

describe('parseFrame (TRD 7.8.5)', () => {
  it('TRD 7.8.5: a valid frame becomes a typed event', () => {
    const frame = parseFrame(JSON.stringify(messageCreated(42)));
    expect(frame.kind).toBe('event');
    if (frame.kind === 'event' && frame.event.type === 'message.created')
      expect(frame.event.data.message.seq).toBe(42);
  });

  it('TRD 7.8.6: an unknown type is reported as unknown, not as invalid', () => {
    expect(
      parseFrame(JSON.stringify({ type: 'reaction.added', eventId: 'x', workspaceId: ORG })),
    ).toEqual({
      kind: 'unknown',
      type: 'reaction.added',
    });
  });

  it.each([
    ['not JSON', '{'],
    ['a JSON array', '[]'],
    ['no type', JSON.stringify({ data: {} })],
  ])('TRD 7.8.5: %s is invalid', (_, raw) => {
    expect(parseFrame(raw).kind).toBe('invalid');
  });

  it('TRD 7.8.5: a binary frame is invalid (the protocol has text frames only)', () => {
    expect(parseFrame(new ArrayBuffer(4)).kind).toBe('invalid');
  });

  it('FE-ADR-010: an unsafe seq drops the frame but names the conversation, so the caller can reload it', () => {
    const frame = messageCreated(42);
    const raw = JSON.stringify(frame).replace('"seq":42', '"seq":9007199254740993');
    expect(parseFrame(raw)).toEqual({
      kind: 'invalid',
      type: 'message.created',
      workspaceId: ORG,
      conversationId: CONVERSATION,
    });
  });

  it('TRD 7.7 rule 7: a pushed message has no clientMessageId; a USER message gets system null', () => {
    const frame = parseFrame(JSON.stringify(messageCreated(42)));
    if (frame.kind !== 'event' || frame.event.type !== 'message.created')
      throw new Error('fixture');
    expect(messageOf(frame.event)).toEqual({
      ...userMessage(42),
      clientMessageId: null,
      system: null,
    });
  });

  it('F6 shape: a SYSTEM message keeps its system object', () => {
    const system = { type: 'memberLeft', actorId: null, userIds: [], name: null };
    const frame = parseFrame(JSON.stringify(systemMessageCreated(9, system)));
    if (frame.kind !== 'event' || frame.event.type !== 'message.created')
      throw new Error('fixture');
    expect(messageOf(frame.event)).toMatchObject({
      kind: 'SYSTEM',
      text: null,
      system,
      clientMessageId: null,
    });
  });
});
