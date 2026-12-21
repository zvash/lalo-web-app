import type { BrowserContext, Route, WebSocketRoute } from '@playwright/test';
import { sessionReady } from './frames';

interface TicketProblem {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds: number;
}

/**
 * POST /v1/realtime/tickets and the WebSocket. Installed by FakeApi for every e2e test, so the app runs with a live
 * connection by default. A test takes control through `sockets`, `ticketProblems` and `autoReady`.
 */
export class FakeRealtime {
  /** Every ticket handed out, in order (a ticket must never be used twice). */
  readonly tickets: string[] = [];
  /** Every socket the page opened, in order. */
  readonly sockets: WebSocketRoute[] = [];
  /** The next ticket requests fail with these, one each (429, 503, ...). */
  readonly ticketProblems: TicketProblem[] = [];
  /** Send session.ready as soon as a socket opens (the real server does). */
  autoReady = true;
  /** Every ticket request, answered or refused. */
  ticketRequests = 0;
  /** Answer every ticket request with 503 REALTIME_UNAVAILABLE, Retry-After 1 (a Valkey outage, Q17). */
  refuseTickets = false;
  /** Close codes of sockets the PAGE closed (sleep, offline, ready timeout), in order. */
  readonly closedByPage: (number | undefined)[] = [];
  readonly #organizationIds: () => readonly string[];

  constructor(organizationIds: () => readonly string[]) {
    this.#organizationIds = organizationIds;
  }

  async install(context: BrowserContext): Promise<void> {
    await context.route('**/v1/realtime/tickets', (route) => this.#ticket(route));
    await context.routeWebSocket('**/v1/realtime**', (ws) => {
      this.sockets.push(ws);
      ws.onMessage(() => {
        // Lalo clients never send data (backend TRD 10.5: 1003). Record nothing; the tests assert on sockets.
      });
      ws.onClose((code) => {
        this.closedByPage.push(code);
      });
      if (this.autoReady) this.ready(ws);
    });
  }

  get last(): WebSocketRoute {
    const ws = this.sockets.at(-1);
    if (ws === undefined) throw new Error('No WebSocket was opened');
    return ws;
  }
  /** The ticket of a socket, read from its URL (`?ticket=`). */
  ticketOf(ws: WebSocketRoute): string | null {
    return new URL(ws.url()).searchParams.get('ticket');
  }
  ready(ws: WebSocketRoute = this.last): void {
    ws.send(JSON.stringify(sessionReady(this.#organizationIds())));
  }
  send(frame: Record<string, unknown>, ws: WebSocketRoute = this.last): void {
    ws.send(JSON.stringify(frame));
  }

  async #ticket(route: Route): Promise<void> {
    this.ticketRequests += 1;
    const failure = this.refuseTickets
      ? { status: 503, code: 'REALTIME_UNAVAILABLE', retryAfterSeconds: 1 }
      : this.ticketProblems.shift();
    if (failure !== undefined) {
      await route.fulfill({
        status: failure.status,
        contentType: 'application/problem+json',
        headers: { 'Retry-After': String(failure.retryAfterSeconds), 'Cache-Control': 'no-store' },
        body: JSON.stringify({ status: failure.status, code: failure.code, title: failure.code }),
      });
      return;
    }
    const ticket = `t${String(this.tickets.length)}`.padEnd(43, 'x'); // 43 base64url characters
    this.tickets.push(ticket);
    await route.fulfill({
      json: { ticket, expiresAt: new Date(Date.now() + 30_000).toISOString() },
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}
