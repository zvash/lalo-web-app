import { it, expect } from 'vitest';
import { seqToMark } from './read-gate';
it('CHT-11: read only with attention and a newer sequence', () => {
  for (const attentive of [true, false])
    for (const readableSeq of [null, 1, 2])
      expect(seqToMark({ attentive, readableSeq, knownReadSeq: 1 })).toBe(
        attentive && readableSeq === 2 ? 2 : null,
      );
});
