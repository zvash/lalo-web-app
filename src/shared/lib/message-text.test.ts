import { describe, expect, it } from 'vitest';
import { MAX_MESSAGE_CODE_POINTS, prepareMessageText } from './message-text';

describe('prepareMessageText (CHT-03)', () => {
  it('normalizes line endings and keeps everything else', () => {
    const prepared = prepareMessageText('  a\r\nb\rc  ');
    expect(prepared.text).toBe('  a\nb\nc  ');
    expect(prepared.canSend).toBe(true);
  });

  it('blocks blank text like the server does', () => {
    expect(prepareMessageText(' \n\t ').canSend).toBe(false);
    expect(prepareMessageText('\u0007\u0000').isBlank).toBe(true);
  });

  it('lets a no-break space through, as the server does', () => {
    expect(prepareMessageText(' ').canSend).toBe(true);
  });

  it('counts code points, not UTF-16 units', () => {
    expect(prepareMessageText('😀').codePoints).toBe(1);
    expect(prepareMessageText('سلام').codePoints).toBe(4);
  });

  it('blocks text over 10,000 code points', () => {
    const atLimit = prepareMessageText('😀'.repeat(MAX_MESSAGE_CODE_POINTS));
    expect(atLimit.canSend).toBe(true);
    const over = prepareMessageText('a'.repeat(MAX_MESSAGE_CODE_POINTS + 1));
    expect(over.isTooLong).toBe(true);
    expect(over.canSend).toBe(false);
  });
});
