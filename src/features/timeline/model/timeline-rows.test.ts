import { it, expect } from 'vitest';
import { createRowBuilder } from './timeline-rows';
import { page } from './fixtures.test-data';
import { openWindow } from './timeline-window';
it('TRD 7.11: day divider before grouped messages', () => {
  const build = createRowBuilder();
  const w = openWindow(page(1, 2));
  const ctx = { meId: 'u', unreadAfterSeq: null, dayKey: String, dayLabel: String };
  const rows = build(w, ctx);
  expect(rows.map((r) => r.kind)).toEqual(['day', 'message', 'message']);
  expect(build(w, ctx)[1]).toBe(rows[1]);
});
