import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { initI18n } from '@/shared/i18n';

// Component tests render in English unless a test changes the language.
initI18n();

afterEach(() => {
  cleanup();
});

// src/test/setup.ts — addition. jsdom 31 has <dialog> and its `open` attribute, but no showModal()/close()
// and no checkVisibility(). The stand-in only toggles `open` and fires `close`; inertness, the Tab wrap and
// Esc are tested in Chromium (Step 2.3).
if (typeof HTMLDialogElement !== 'undefined' && !('showModal' in HTMLDialogElement.prototype)) {
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      if (!this.open) return;
      this.open = false;
      this.dispatchEvent(new Event('close'));
    },
  });
}
if (typeof Element !== 'undefined' && !('checkVisibility' in Element.prototype)) {
  Object.assign(Element.prototype, { checkVisibility: () => true });
}

// jsdom has no layout. The Chromium picker test checks the actual scroll position.
if (typeof Element !== 'undefined' && !('scrollIntoView' in Element.prototype)) {
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: () => undefined,
  });
}
