import { it, expect } from 'vitest';
import {
  normalizeSingleLine,
  normalizeMultiLine,
  codePoints,
  isJavaBlank,
  hasLineSeparator,
} from './text';
it('ORG-01: names lose controls and outer space separators like the server', () => {
  expect(normalizeSingleLine('\u0007  Acme\u00A0Design\u00A0 ')).toBe('Acme\u00A0Design');
  expect(hasLineSeparator(normalizeSingleLine('a\u2028b'))).toBe(true);
});
it('ORG-01: names are normalized to NFC', () => {
  const name = normalizeSingleLine('Cafe\u0301');
  expect(name).toBe('Café');
  expect(codePoints(name)).toBe(4);
});
it('ORG-01: descriptions keep line breaks and tabs', () => {
  expect(normalizeMultiLine('a\r\nb\tc\u0000')).toBe('a\nb\tc');
});
it('ORG-01: code points count an emoji as one', () => {
  expect(codePoints('👍')).toBe(1);
});
it('ORG-01: a no-break space alone is not blank for Java, but it is trimmed first', () => {
  expect(isJavaBlank('\u00a0')).toBe(false);
  expect(isJavaBlank(normalizeSingleLine('\u00a0'))).toBe(true);
});
