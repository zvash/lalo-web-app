import { expect, it } from 'vitest';
import { realtimeSocketUrl } from './browser-ports';

it.each([
  [null, 'http://127.0.0.1:3000/o/x', 'ws://127.0.0.1:3000/v1/realtime?ticket=T'],
  [null, 'https://app.lalo.example/', 'wss://app.lalo.example/v1/realtime?ticket=T'],
  [
    'wss://rt.lalo.example/v1/realtime',
    'https://app.lalo.example/',
    'wss://rt.lalo.example/v1/realtime?ticket=T',
  ],
])('TRD 10.2: realtimeUrl %s on %s → %s', (configured, page, expected) => {
  expect(realtimeSocketUrl(configured, page, 'T')).toBe(expected);
});
