import { expect, it, vi } from 'vitest';
import { createSerialQueue } from './serial';

it('FQA-08: tasks of one key run in order, even when the first one waits', async () => {
  const queue = createSerialQueue(vi.fn());
  const order: string[] = [];
  let release: () => void = () => undefined;
  const slow = new Promise<void>((resolve) => {
    release = resolve;
  });
  const first = queue.run('a', async () => {
    await slow;
    order.push('a1');
  });
  const second = queue.run('a', () => {
    order.push('a2');
  });
  const other = queue.run('b', () => {
    order.push('b1');
  });
  await other;
  expect(order).toEqual(['b1']); // another conversation does not wait
  release();
  await Promise.all([first, second]);
  expect(order).toEqual(['b1', 'a1', 'a2']);
  expect(queue.size).toBe(0);
});

it('a failing task is reported and the chain goes on', async () => {
  const onError = vi.fn();
  const queue = createSerialQueue(onError);
  const done = vi.fn();
  void queue.run('a', () => {
    throw new Error('boom');
  });
  await queue.run('a', done);
  expect(onError).toHaveBeenCalledTimes(1);
  expect(done).toHaveBeenCalledTimes(1);
});
