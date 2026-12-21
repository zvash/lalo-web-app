/**
 * Everything the connection state machine needs from the outside world (TRD 7.8.2). The browser versions are in
 * browser-ports.ts; the unit tests pass fakes (src/test/fakes/fake-realtime.ts), so time, sockets, the network and
 * randomness are all under the test's control. Backend analogy: ports and adapters.
 */
export type TimerHandle = ReturnType<typeof globalThis.setTimeout>;

export interface Clock {
  now(): number;
  setTimeout(callback: () => void, ms: number): TimerHandle;
  clearTimeout(handle: TimerHandle): void;
  setInterval(callback: () => void, ms: number): TimerHandle;
  clearInterval(handle: TimerHandle): void;
}

export interface SocketCallbacks {
  readonly onOpen: () => void;
  /** `event.data` of a message: a string for a text frame. */
  readonly onMessage: (data: unknown) => void;
  /** Also after `error`: the browser always follows an error with a close. Code 1006 = no close frame. */
  readonly onClose: (code: number) => void;
}
export interface RealtimeSocket {
  close(code?: number): void;
}
/** Opens a WebSocket. Only transport/browser-ports.ts calls `new WebSocket` (TRD 6.2). */
export type OpenSocket = (url: string, callbacks: SocketCallbacks) => RealtimeSocket;

/** POST /v1/realtime/tickets. Throws ApiError (status 0 for a network error). */
export type FetchTicket = (signal: AbortSignal) => Promise<{ readonly ticket: string }>;

export interface LifecycleHandlers {
  readonly online: () => void;
  readonly offline: () => void;
  readonly visible: () => void;
  readonly hidden: () => void;
  readonly freeze: () => void;
  readonly resume: () => void;
}
/** Network and Page Lifecycle signals (TRD 7.8.4). */
export interface LifecycleSignals {
  isOnline(): boolean;
  listen(handlers: LifecycleHandlers): () => void;
}
