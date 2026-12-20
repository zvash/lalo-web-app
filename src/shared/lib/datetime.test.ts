import { describe, expect, it, vi } from 'vitest';
import {
  createDateFormatter,
  createDateTimeFormatter,
  createDayFormatter,
  createTimeFormatter,
} from './datetime';

describe('date and time display', () => {
  it('shows UTC times in the profile time zone', () => {
    const format = createTimeFormatter('Asia/Tehran');
    expect(format('2026-12-16T09:30:00Z')).toBe('01:00 PM');
  });

  it('TRD 7.11: times use English digits in a browser set to Persian', () => {
    const language = vi.spyOn(navigator, 'language', 'get').mockReturnValue('fa-IR');
    try {
      const format = createTimeFormatter('UTC');
      expect(format('2026-12-16T09:30:00Z')).toBe('09:30 AM');
    } finally {
      language.mockRestore();
    }
  });

  it('formats calendar days', () => {
    expect(createDayFormatter('UTC')('2026-12-16T09:30:00Z')).toBe('Wednesday, December 16, 2026');
  });
});

it('TRD 7.11: shows the local calendar date in English', () => {
  const iso = '2026-11-30T22:00:00Z';
  expect(createDateFormatter('Asia/Tehran')(iso)).toBe('December 1, 2026');
  expect(createDateTimeFormatter('Asia/Tehran')(iso)).toContain('01:30 AM');
});
