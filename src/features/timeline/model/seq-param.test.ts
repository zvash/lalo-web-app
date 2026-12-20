import { it, expect } from 'vitest';
import { parseSeqParam } from './seq-param';
it.each(['0', '-1', '1e2', '9007199254740992', ' 1'])('CHT-09: ignore %s', (s) => {
  expect(parseSeqParam(s)).toBeNull();
});
