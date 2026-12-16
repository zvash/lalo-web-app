import { v7 as uuidv7 } from 'uuid';

/**
 * Client-generated IDs (TRD section 7.7).
 *
 * - `clientMessageId`: a UUIDv7 that the app creates once per message, before the first
 *   send attempt. Every retry of that message reuses the same value, so the backend
 *   stores the message only once (PRD CHT-07, backend TRD 8.3).
 * - `Idempotency-Key`: a UUIDv7 that the app creates once per user action on routes that
 *   require the header (backend TRD 9.1), for example "create group". Every retry of
 *   that action reuses the same key.
 *
 * Never create a new ID inside a retry loop.
 */
export type ClientMessageId = string & { readonly __brand: 'ClientMessageId' };
export type IdempotencyKey = string & { readonly __brand: 'IdempotencyKey' };

export function newClientMessageId(): ClientMessageId {
  return uuidv7() as ClientMessageId;
}

export function newIdempotencyKey(): IdempotencyKey {
  return uuidv7() as IdempotencyKey;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
