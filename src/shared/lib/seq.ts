/**
 * Message sequence numbers (TRD section 7.10, FE-ADR-010).
 *
 * The backend uses signed 64-bit integers. JavaScript numbers are exact only up to
 * 2^53 - 1. A conversation will never reach that size, so the app keeps sequence numbers
 * as numbers and checks them at the API and WebSocket boundary. A value that is not a
 * safe, non-negative integer is a contract error: the caller drops the event and
 * reloads the data over REST.
 */
export type Seq = number;

export function isSeq(value: unknown): value is Seq {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export class UnsafeSequenceError extends Error {
  readonly value: unknown;

  constructor(value: unknown) {
    super('A sequence number is not a safe integer.');
    this.name = 'UnsafeSequenceError';
    this.value = value;
  }
}

export function toSeq(value: unknown): Seq {
  if (!isSeq(value)) {
    throw new UnsafeSequenceError(value);
  }
  return value;
}

/** Merge two read positions: read state only moves forward (TRD 10.4 in the backend TRD). */
export function maxSeq(a: Seq, b: Seq): Seq {
  return a >= b ? a : b;
}
