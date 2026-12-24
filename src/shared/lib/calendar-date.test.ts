import { describe, expect, it } from 'vitest';
import { isCalendarDate, startOfDay } from './calendar-date';

it.each([
  ['2026-11-01', true],
  ['2024-02-29', true],
  ['2026-02-30', false],
  ['2026-13-01', false],
  ['0026-11-01', false], // a half-typed year in a date field
  ['2026-11-1', false],
  ['yesterday', false],
  ['', false],
])('SRC-03: %j is a calendar day: %s', (value, expected) => {
  expect(isCalendarDate(value)).toBe(expected);
});

describe('TRD 7.11: the start of a day in the profile time zone', () => {
  it.each([
    ['UTC', '2026-11-01', '2026-11-01T00:00:00Z'],
    ['Asia/Tehran', '2026-11-01', '2026-10-31T20:30:00Z'],
    ['America/New_York', '2026-07-01', '2026-07-01T04:00:00Z'],
    ['America/New_York', '2026-11-01', '2026-11-01T04:00:00Z'], // the clocks change at 02:00 that day
    ['America/New_York', '2026-11-02', '2026-11-02T05:00:00Z'],
    ['Pacific/Kiritimati', '2026-01-01', '2025-12-31T10:00:00Z'], // UTC+14
    ['Pacific/Pago_Pago', '2026-01-01', '2026-01-01T11:00:00Z'], // UTC-11
    ['Asia/Beirut', '2026-03-29', '2026-03-28T22:00:00Z'], // 00:00 does not exist: the day starts at 01:00
    ['America/Havana', '2026-11-01', '2026-11-01T04:00:00Z'], // 00:00 exists twice: the first one
  ])('%s, %s starts at %s', (zone, date, instant) => {
    expect(startOfDay(date, zone)).toBe(instant);
  });
});
