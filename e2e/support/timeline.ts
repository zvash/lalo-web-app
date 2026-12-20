// e2e/support/timeline.ts
import type { Locator } from '@playwright/test';

/** Rendered rows by index with their box (TRD 9.5: measure, never screenshot). */
export function rowBoxes(timeline: Locator) {
  return timeline.locator('li[data-index]').evaluateAll((items) =>
    items
      .map((li) => ({
        index: Number(li.getAttribute('data-index')),
        key: li.getAttribute('data-key') ?? '',
        top: li.getBoundingClientRect().top,
        bottom: li.getBoundingClientRect().bottom,
      }))
      .sort((a, b) => a.index - b.index),
  );
}
export async function overlaps(timeline: Locator): Promise<number[]> {
  const boxes = await rowBoxes(timeline);
  return boxes
    .slice(1)
    .filter((box, i) => box.top < (boxes[i]?.bottom ?? 0) - 1)
    .map((box) => box.index);
}
/** The first row whose top is inside the scroll area, and that top relative to the area. */
export function topVisibleRow(timeline: Locator) {
  return timeline.evaluate((area) => {
    const areaTop = area.getBoundingClientRect().top;
    const rows = Array.from(area.querySelectorAll<HTMLElement>('li[data-index]')).map((li) => ({
      key: li.dataset.key ?? '',
      top: li.getBoundingClientRect().top - areaTop,
    }));
    return rows.filter((r) => r.top >= -1).sort((a, b) => a.top - b.top)[0] ?? null;
  });
}
