import { it, expect } from 'vitest';
import { createAttentionStore } from './page-attention';
it('CHT-11: hidden or blurred pages cannot read', () => {
  for (const focus of [true, false])
    for (const visible of [true, false])
      expect(
        createAttentionStore({
          hasFocus: () => focus,
          visibilityState: () => (visible ? 'visible' : 'hidden'),
          listen: () => () => undefined,
        }).getSnapshot(),
      ).toBe(focus && visible);
});
