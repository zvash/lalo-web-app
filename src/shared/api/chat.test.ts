import { it, expect } from 'vitest';
import { checkMessage } from './chat';
it('TRD 7.10: reject unsafe sequence', () => {
  expect(() => checkMessage({ seq: 2 ** 53 })).toThrow();
});
