import { describe, expect, it, vi } from 'vitest';
import {
  FakeClock,
  FakeSignals,
  FakeSockets,
  FakeTickets,
  settle,
  ticketError,
} from '@/test/fakes/fake-realtime';
import type { WorkspaceEvent, SessionReady } from '../model/events';
import {
  messageCreated,
  serverShutdown,
  sessionReady,
  sessionRevoked,
} from '../model/frames.test-data';
import { READY_TIMEOUT_MS, RealtimeClient, TICKET_REFUSED_RETRY_MS } from './realtime-client';

function harness(options: { random?: number; online?: boolean; rejectOpen?: boolean } = {}) {
  const clock = new FakeClock();
  const sockets = new FakeSockets();
  const signals = new FakeSignals();
  signals.online = options.online ?? true;
  const tickets = new FakeTickets();
  const dispatched: WorkspaceEvent[] = [];
  const reconciles: (SessionReady | null)[] = [];
  const onSessionEnded = vi.fn();
  const client = new RealtimeClient({
    fetchTicket: tickets.fetch,
    openSocket: options.rejectOpen
      ? () => {
          throw new Error('Socket refused');
        }
      : sockets.open,
    socketUrl: (ticket) => `ws://127.0.0.1:3000/v1/realtime?ticket=${ticket}`,
    clock,
    random: () => options.random ?? 0.5,
    signals,
    dispatch: (event) => dispatched.push(event),
    reconcile: (ready) => {
      reconciles.push(ready);
      return Promise.resolve();
    },
    onSessionEnded,
  });
  /** start() and get to `live` on the first socket. */
  async function goLive() {
    client.start();
    await settle(); // the ticket response
    sockets.last.open();
    sockets.last.send(sessionReady());
    await settle(); // the reconcile
  }
  /** After a close: wait the delay, take the new ticket, open, ready. */
  async function reconnect() {
    const delay = (client.getSnapshot().retryAt ?? clock.now()) - clock.now();
    clock.advance(delay);
    await settle();
    sockets.last.open();
    sockets.last.send(sessionReady());
    await settle();
  }
  const delay = () => (client.getSnapshot().retryAt ?? Number.NaN) - clock.now();
  return {
    client,
    clock,
    sockets,
    signals,
    tickets,
    dispatched,
    reconciles,
    onSessionEnded,
    goLive,
    reconnect,
    delay,
  };
}

describe('RealtimeClient: the happy path (TRD 7.8.2)', () => {
  it('CHT-05: ticket → socket → session.ready → reconcile → live, then events flow', async () => {
    const h = harness();
    h.client.start();
    expect(h.client.getSnapshot().phase).toBe('ticket');
    await settle();
    expect(h.sockets.last.ticket).toBe(h.tickets.issued[0]);
    expect(h.client.getSnapshot().status).toBe('connecting');
    h.sockets.last.open();
    h.sockets.last.send(messageCreated(41)); // before session.ready: dropped (backend TRD 10.1)
    h.sockets.last.send(sessionReady());
    await settle();
    expect(h.reconciles).toHaveLength(1);
    expect(h.client.getSnapshot()).toMatchObject({
      phase: 'live',
      status: 'live',
      downSince: null,
    });
    h.sockets.last.send(messageCreated(42));
    expect(h.dispatched.map((e) => e.type)).toEqual(['message.created']);
  });

  it('TRD 7.8.5: events that arrive during the reconciliation wait, then come in order', async () => {
    const h = harness();
    let finish: () => void = () => undefined;
    const client = new RealtimeClient({
      fetchTicket: h.tickets.fetch,
      openSocket: h.sockets.open,
      socketUrl: (t) => `ws://x/v1/realtime?ticket=${t}`,
      clock: h.clock,
      random: () => 0.5,
      signals: h.signals,
      dispatch: (event) => h.dispatched.push(event),
      reconcile: () => new Promise<void>((resolve) => (finish = resolve)),
      onSessionEnded: vi.fn(),
    });
    client.start();
    await settle();
    h.sockets.last.open();
    h.sockets.last.send(sessionReady());
    h.sockets.last.send(messageCreated(41));
    h.sockets.last.send(messageCreated(42));
    await settle();
    expect(client.getSnapshot().phase).toBe('reconciling');
    expect(h.dispatched).toHaveLength(0);
    finish();
    await settle();
    expect(
      h.dispatched.map((e) => (e.type === 'message.created' ? e.data.message.seq : 0)),
    ).toEqual([41, 42]);
    expect(client.getSnapshot().phase).toBe('live');
  });

  it('FQA-08: a repeated eventId is dispatched once', async () => {
    const h = harness();
    await h.goLive();
    const frame = messageCreated(42);
    h.sockets.last.send(frame);
    h.sockets.last.send(frame);
    expect(h.dispatched).toHaveLength(1);
    expect(h.client.duplicates).toBe(1);
  });

  it('TRD 7.8.2: the snapshot keeps its identity until something changes (useSyncExternalStore)', async () => {
    const h = harness();
    const listener = vi.fn();
    h.client.subscribe(listener);
    await h.goLive();
    const snapshot = h.client.getSnapshot();
    expect(h.client.getSnapshot()).toBe(snapshot);
    const calls = listener.mock.calls.length;
    h.sockets.last.send(messageCreated(42)); // an event is not a state change
    expect(listener).toHaveBeenCalledTimes(calls);
  });
});

describe('RealtimeClient: close codes (TRD 7.8.3, backend TRD 10.5)', () => {
  // random() = 0.5 → the first backoff is 500 ms, the second 1,000 ms (full jitter, ceilings 1 s, 2 s, …).
  it.each([
    [1000, 'closed-1000', 500],
    [1001, 'closed-1001', 500],
    [1006, 'closed-1006', 500],
    [4999, 'closed-4999', 500],
    [1011, 'server-error', 500],
    [1013, 'try-again-later', 500],
    [4004, 'pong-timeout', 500],
    [4005, 'slow-consumer', 500],
    [1012, 'service-restart', 2_500], // no server.shutdown: random 0–5 s
    [4003, 'too-many-sessions', 60_000],
    [1003, 'client-protocol-error', 60_000],
    [1009, 'client-protocol-error', 60_000],
  ])('close %i → waits (%s) %i ms, then asks for a NEW ticket', async (code, reason, delay) => {
    const h = harness();
    await h.goLive();
    h.sockets.last.serverClose(code);
    expect(h.client.getSnapshot()).toMatchObject({
      phase: 'waiting',
      status: 'reconnecting',
      reason,
    });
    expect(h.delay()).toBe(delay);
    h.clock.advance(delay - 1);
    await settle();
    expect(h.tickets.issued).toHaveLength(1);
    h.clock.advance(1);
    await settle();
    expect(h.tickets.issued).toHaveLength(2);
    expect(h.sockets.last.ticket).toBe(h.tickets.issued[1]); // never reuse a ticket
    expect(new Set(h.sockets.all.map((s) => s.ticket)).size).toBe(2);
  });

  it('TRD 7.8.3: 4001 stops for good and starts the session end flow', async () => {
    const h = harness();
    await h.goLive();
    h.sockets.last.serverClose(4001);
    expect(h.client.getSnapshot()).toMatchObject({ phase: 'stopped', reason: 'session-revoked' });
    expect(h.onSessionEnded).toHaveBeenCalledTimes(1);
    h.clock.advance(10 * 60_000);
    await settle();
    expect(h.tickets.issued).toHaveLength(1);
    expect(h.signals.listening).toBe(false);
  });

  it('ID-12: session.revoked starts the session end flow', async () => {
    const h = harness();
    await h.goLive();
    h.sockets.last.send(sessionRevoked());
    expect(h.onSessionEnded).toHaveBeenCalledTimes(1);
  });

  it('FQA-07: 1012 after server.shutdown waits reconnectAfterMs and does not count as a failure', async () => {
    const h = harness();
    await h.goLive();
    h.sockets.last.send(serverShutdown(1_500));
    h.sockets.last.serverClose(1012);
    expect(h.delay()).toBe(1_500);
    await h.reconnect();
    h.sockets.last.serverClose(1006); // a failure after the restart: still the first backoff
    expect(h.delay()).toBe(500);
  });

  it('Q11: after server.shutdown, a 1006 instead of 1012 also waits reconnectAfterMs', async () => {
    const h = harness();
    await h.goLive();
    h.sockets.last.send(serverShutdown(4_000));
    h.sockets.last.serverClose(1006);
    expect(h.delay()).toBe(4_000);
  });

  it('TRD 7.8.3: failures in a row grow the backoff ceiling to 30 s (full jitter)', async () => {
    const h = harness({ random: 0.999_999 });
    h.client.start();
    const delays: number[] = [];
    for (let i = 0; i < 7; i++) {
      await settle();
      h.sockets.last.serverClose(1006); // the upgrade was refused: no `open`
      delays.push(h.delay());
      h.clock.advance(h.delay());
    }
    expect(delays).toEqual([999, 1_999, 3_999, 7_999, 15_999, 29_999, 29_999]);
  });

  it('TRD 7.8.2: `attempt` resets after 60 s live', async () => {
    const h = harness();
    h.client.start();
    await settle();
    h.sockets.last.serverClose(1006); // attempt 1
    h.clock.advance(h.delay());
    await settle();
    h.sockets.last.serverClose(1006); // attempt 2
    await h.reconnect();
    h.clock.advance(59_000);
    h.sockets.last.serverClose(1006);
    expect(h.delay()).toBe(2_000); // still attempt 2: ceiling 4 s × 0.5
    await h.reconnect();
    h.clock.advance(60_000);
    h.sockets.last.serverClose(1006);
    expect(h.delay()).toBe(500);
  });
});

describe('RealtimeClient: tickets (TRD 7.8.3)', () => {
  it.each([429, 503])('TRD 7.8.3: retry and online respect Retry-After on %i', async (status) => {
    const h = harness();
    h.tickets.failures.push(ticketError(status, 7));
    h.client.start();
    await settle();
    h.clock.advance(2000);
    h.client.retryNow();
    h.signals.goOffline();
    h.signals.goOnline();
    h.clock.advance(4999);
    expect(h.tickets.signals).toHaveLength(1);
    h.clock.advance(1);
    expect(h.tickets.signals).toHaveLength(2);
  });

  it('TRD 10.8: a synchronous socket failure retries without propagating browser details', async () => {
    const h = harness({ rejectOpen: true });
    h.client.start();
    await settle();
    expect(h.client.getSnapshot().phase).toBe('waiting');
    h.clock.advance(1000);
    await settle();
    expect(h.tickets.issued).toHaveLength(2);
    h.client.stop();
  });

  it('TRD 7.8.3: 429 waits Retry-After, never less', async () => {
    const h = harness();
    h.tickets.failures.push(ticketError(429, 7));
    h.client.start();
    await settle();
    expect(h.client.getSnapshot().reason).toBe('ticket-rate-limited');
    h.clock.advance(6_999);
    await settle();
    expect(h.tickets.signals).toHaveLength(1);
    h.clock.advance(1);
    await settle();
    expect(h.tickets.signals).toHaveLength(2);
  });

  it('TRD 7.8.3: 503 waits max(Retry-After, backoff)', async () => {
    const h = harness({ random: 0.999 });
    h.tickets.failures.push(ticketError(503, 1), ticketError(503, 1));
    h.client.start();
    await settle();
    expect(h.delay()).toBe(1_000); // backoff 999 < Retry-After 1 s
    h.clock.advance(1_000);
    await settle();
    expect(h.delay()).toBe(1_998); // backoff 1,998 > Retry-After
  });

  it('Q22: a 4xx that a repeat cannot fix retries after 60 s', async () => {
    const h = harness();
    h.tickets.failures.push(ticketError(403));
    h.client.start();
    await settle();
    expect(h.delay()).toBe(TICKET_REFUSED_RETRY_MS);
  });

  it('TRD 7.8.3: no ticket while offline; online asks at once', async () => {
    const h = harness({ online: false });
    h.client.start();
    expect(h.client.getSnapshot()).toMatchObject({ phase: 'offline', status: 'offline' });
    h.clock.advance(120_000);
    await settle();
    expect(h.tickets.signals).toHaveLength(0);
    h.signals.goOnline();
    expect(h.tickets.signals).toHaveLength(1);
  });

  it('TRD 7.8.4: going offline closes a live socket; online reconnects at once with attempt 0', async () => {
    const h = harness();
    await h.goLive();
    const first = h.sockets.last;
    h.signals.goOffline();
    expect(first.closedWith).toBe(1000);
    expect(h.client.getSnapshot().phase).toBe('offline');
    h.clock.advance(60_000);
    await settle();
    expect(h.tickets.issued).toHaveLength(1);
    h.signals.goOnline();
    await settle();
    expect(h.tickets.issued).toHaveLength(2);
  });

  it('TRD 7.8.2: stop() aborts a running ticket request and nothing happens afterwards', async () => {
    const h = harness();
    h.client.start();
    h.client.stop();
    expect(h.tickets.signals[0]?.aborted).toBe(true);
    await settle();
    expect(h.sockets.all).toHaveLength(0);
    h.clock.advance(120_000);
    expect(h.clock.pendingTimers).toBe(0);
  });
});

describe('RealtimeClient: liveness (TRD 7.8.4)', () => {
  it('TRD 7.8.2: no session.ready within 10 s → close and retry with backoff', async () => {
    const h = harness();
    h.client.start();
    await settle();
    h.sockets.last.open();
    h.clock.advance(READY_TIMEOUT_MS);
    expect(h.sockets.last.closedWith).toBe(1000);
    expect(h.client.getSnapshot()).toMatchObject({ phase: 'waiting', reason: 'ready-timeout' });
  });

  it('TRD 7.8.4: a timer more than 30 s late means the device slept: reconnect at once', async () => {
    const h = harness();
    await h.goLive();
    const before = h.sockets.last;
    h.clock.sleep(40_000);
    h.clock.advance(0); // the late tick fires once
    await settle();
    expect(before.closedWith).toBe(1000);
    expect(h.tickets.issued).toHaveLength(2);
  });

  it('TRD 7.8.4: visible again after more than 60 s hidden → reconcile while the socket stays live', async () => {
    const h = harness();
    await h.goLive();
    h.signals.emit('hidden');
    h.clock.advance(61_000);
    h.signals.emit('visible');
    expect(h.client.getSnapshot().status).toBe('live'); // no banner for this
    await settle();
    expect(h.reconciles).toEqual([expect.anything(), null]);
    expect(h.sockets.all).toHaveLength(1);
  });

  it('TRD 7.8.4: a short hide does not reconcile', async () => {
    const h = harness();
    await h.goLive();
    h.signals.emit('hidden');
    h.clock.advance(10_000);
    h.signals.emit('visible');
    await settle();
    expect(h.reconciles).toHaveLength(1);
  });

  it('Q10: resume after more than 30 s frozen is a wake-up: a new ticket at once', async () => {
    const h = harness();
    await h.goLive();
    h.signals.emit('freeze');
    h.clock.sleep(31_000);
    h.signals.emit('resume');
    await settle();
    expect(h.tickets.issued).toHaveLength(2);
  });
});
