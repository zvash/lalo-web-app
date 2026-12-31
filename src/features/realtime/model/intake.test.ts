import { describe, expect, it, vi } from 'vitest';
import { createIntake } from './intake';
import { isWorkspaceEvent, parseFrame, type WorkspaceEvent } from './events';
import { conversationRead, messageCreated } from './frames.test-data';

const event = (frame: Record<string, unknown>): WorkspaceEvent => {
  const parsed = parseFrame(JSON.stringify(frame));
  if (parsed.kind !== 'event' || !isWorkspaceEvent(parsed.event)) throw new Error('fixture');
  return parsed.event;
};

describe('intake (TRD 7.8.5)', () => {
  it('FQA-08: the same eventId twice is dispatched once', () => {
    const dispatch = vi.fn<(event: WorkspaceEvent) => void>();
    const intake = createIntake({ dispatch, onOverflow: vi.fn() });
    const e = event(messageCreated(41));
    intake.accept(e);
    intake.accept(e);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(intake.duplicates).toBe(1);
  });

  it('TRD 7.8.5: holds events during reconciliation and releases them in arrival order', () => {
    const dispatch = vi.fn<(event: WorkspaceEvent) => void>();
    const intake = createIntake({ dispatch, onOverflow: vi.fn() });
    intake.hold();
    const [a, b] = [event(messageCreated(41)), event(conversationRead(41))];
    intake.accept(a);
    intake.accept(b);
    expect(dispatch).not.toHaveBeenCalled();
    intake.release();
    expect(dispatch.mock.calls.map(([e]) => e)).toEqual([a, b]);
    expect(intake.holding).toBe(false);
  });

  it('TRD 7.8.5: a repeat that arrives while holding is still dropped', () => {
    const dispatch = vi.fn<(event: WorkspaceEvent) => void>();
    const intake = createIntake({ dispatch, onOverflow: vi.fn() });
    const e = event(messageCreated(41));
    intake.hold();
    intake.accept(e);
    intake.accept(e);
    intake.release();
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it('Q22: too many held events → onOverflow once, and the held events are dropped', () => {
    const dispatch = vi.fn<(event: WorkspaceEvent) => void>();
    const onOverflow = vi.fn();
    const intake = createIntake({ dispatch, onOverflow, maxHeld: 2 });
    intake.hold();
    for (const seq of [41, 42, 43]) intake.accept(event(messageCreated(seq)));
    expect(onOverflow).toHaveBeenCalledTimes(1);
    intake.release();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('TRD 7.8.5: discard() forgets held events after a close; their IDs stay remembered', () => {
    const dispatch = vi.fn<(event: WorkspaceEvent) => void>();
    const intake = createIntake({ dispatch, onOverflow: vi.fn() });
    const e = event(messageCreated(41));
    intake.hold();
    intake.accept(e);
    intake.discard();
    intake.accept(e); // the same frame again after the reconnect
    expect(dispatch).not.toHaveBeenCalled();
  });
});
