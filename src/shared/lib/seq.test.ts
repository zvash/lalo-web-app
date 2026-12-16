import { describe, expect, it } from 'vitest';
import { isSeq, maxSeq, toSeq, UnsafeSequenceError } from './seq';

describe('sequence numbers (FE-ADR-010)', () => {
  it('accepts zero and safe positive integers', () => {
    expect(isSeq(0)).toBe(true);
    expect(isSeq(42)).toBe(true);
    expect(isSeq(Number.MAX_SAFE_INTEGER)).toBe(true);
  });

  it('rejects values that lose precision or are not integers', () => {
    expect(isSeq(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
    expect(isSeq(-1)).toBe(false);
    expect(isSeq(1.5)).toBe(false);
    expect(isSeq('42')).toBe(false);
    expect(() => toSeq(2 ** 60)).toThrow(UnsafeSequenceError);
  });

  it('CHT-11: merges read positions by maximum', () => {
    expect(maxSeq(5, 9)).toBe(9);
    expect(maxSeq(9, 5)).toBe(9);
  });
});
