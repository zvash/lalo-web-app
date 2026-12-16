import { describe, expect, it } from 'vitest';
import { createDayFormatter, createTimeFormatter } from './datetime';

describe('date and time display', () => {
  it('shows UTC times in the profile time zone', () => {
    const format = createTimeFormatter('en-GB', 'Asia/Tehran');
    expect(format('2026-12-16T09:30:00Z')).toBe('13:00');
  });

  it('uses the UI language, including its digits', () => {
    const format = createTimeFormatter('fa', 'UTC');
    expect(format('2026-12-16T09:30:00Z')).toBe('۰۹:۳۰');
  });

  it('formats calendar days', () => {
    expect(createDayFormatter('en-US', 'UTC')('2026-12-16T09:30:00Z')).toBe(
      'Wednesday, December 16, 2026',
    );
  });
});
