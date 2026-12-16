import { describe, expect, it } from 'vitest';
import { isUuid, newClientMessageId, newIdempotencyKey } from './ids';

describe('client-generated IDs', () => {
  it('CHT-07: creates a UUIDv7 clientMessageId', () => {
    const id = newClientMessageId();
    expect(isUuid(id)).toBe(true);
    // The version nibble is the first character of the third group.
    expect(id.split('-')[2]?.[0]).toBe('7');
  });

  it('creates IDs that sort by creation time', () => {
    const ids = Array.from({ length: 50 }, () => newIdempotencyKey());
    expect([...ids].sort()).toEqual(ids);
  });
});
