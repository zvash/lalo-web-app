import { it, expect, vi } from 'vitest';
import { nextAttempt } from './idempotent-attempt';
import { newIdempotencyKey } from './ids';
const body = { name: 'Acme' };
it('ORG-01: the first click makes a key', () => {
  const make = vi.fn(newIdempotencyKey);
  expect(nextAttempt(null, body, make).key).toBeTruthy();
  expect(make).toHaveBeenCalledOnce();
});
it('ORG-01: a second click with the same body reuses the Idempotency-Key', () => {
  const first = nextAttempt(null, body);
  const make = vi.fn(newIdempotencyKey);
  expect(nextAttempt(first, { ...body }, make)).toBe(first);
  expect(make).not.toHaveBeenCalled();
});
it('ORG-01: a changed body gets a new key', () => {
  const first = nextAttempt(null, body);
  expect(nextAttempt(first, { name: 'New' }).key).not.toBe(first.key);
});
it('ORG-01: the same body after a reset gets a new key', () => {
  expect(nextAttempt(null, body).key).not.toBe(nextAttempt(null, body).key);
});
