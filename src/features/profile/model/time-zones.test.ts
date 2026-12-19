import { it, expect } from 'vitest';
import { timeZoneOptions, deviceTimeZone } from './time-zones';
it('USR-01: the time zone list starts with UTC and keeps the current value', () => {
  expect(timeZoneOptions('Asia/Kolkata', () => ['Asia/Calcutta', 'UTC'])).toEqual([
    'UTC',
    'Asia/Calcutta',
    'Asia/Kolkata',
  ]);
});
it('USR-01: the list is sorted', () => {
  expect(timeZoneOptions('UTC', () => ['Europe/Paris', 'Asia/Tehran'])).toEqual([
    'UTC',
    'Asia/Tehran',
    'Europe/Paris',
  ]);
});
it('USR-01: an empty device time zone is unavailable', () => {
  expect(deviceTimeZone(() => '')).toBeNull();
});
