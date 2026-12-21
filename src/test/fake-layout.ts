// src/test/fake-layout.ts
import { vi } from 'vitest';

/** jsdom has no layout (E4): give the timeline area and each row a height, so the virtualizer renders rows. */
export function installFakeLayout({ viewport = 600, row = 40 } = {}): void {
  // clientHeight and clientWidth live on Element.prototype in jsdom, offsetHeight on HTMLElement.prototype.
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function (this: Element) {
    return this instanceof HTMLElement && this.dataset.testid === 'timeline' ? viewport : 0;
  });
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.hasAttribute('data-index') ? row : 0;
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = (): void => undefined;
      unobserve = (): void => undefined;
      disconnect = (): void => undefined;
    },
  );
}
