import type { Clock, LifecycleSignals, OpenSocket } from './ports';

/**
 * The real browser behind the ports (TRD 7.8.2). The only file that creates a WebSocket (TRD 6.2, ESLint).
 *
 * The browser answers the server's ping frames by itself (RFC 6455 §5.5.2); JavaScript never sees pings or pongs.
 * `error` carries no details and is always followed by `close`, so only `close` decides what happens next.
 */
export const openBrowserSocket: OpenSocket = (url, callbacks) => {
  const socket = new WebSocket(url);
  socket.addEventListener('open', () => {
    callbacks.onOpen();
  });
  socket.addEventListener('message', (event: MessageEvent<unknown>) => {
    callbacks.onMessage(event.data);
  });
  socket.addEventListener('close', (event: CloseEvent) => {
    callbacks.onClose(event.code);
  });
  return {
    close: (code = 1000) => {
      socket.close(code);
    },
  };
};

/** Wall-clock time: Date.now() keeps counting while a laptop sleeps, which is what the drift check needs. */
export const browserClock: Clock = {
  now: () => Date.now(),
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) => {
    globalThis.clearTimeout(handle);
  },
  setInterval: (callback, ms) => globalThis.setInterval(callback, ms),
  clearInterval: (handle) => {
    globalThis.clearInterval(handle);
  },
};

/** `online`/`offline` (window), `visibilitychange`, `freeze` and `resume` (document, Page Lifecycle API). */
export const browserSignals: LifecycleSignals = {
  isOnline: () => navigator.onLine,
  listen: (handlers) => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') handlers.visible();
      else handlers.hidden();
    };
    window.addEventListener('online', handlers.online);
    window.addEventListener('offline', handlers.offline);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('freeze', handlers.freeze); // Chromium only; other browsers never fire it
    document.addEventListener('resume', handlers.resume);
    return () => {
      window.removeEventListener('online', handlers.online);
      window.removeEventListener('offline', handlers.offline);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('freeze', handlers.freeze);
      document.removeEventListener('resume', handlers.resume);
    };
  },
};

/** TRD 10.2: `realtimeUrl` null → ws(s)://<page host>/v1/realtime. The ticket is the only query parameter. */
export function realtimeSocketUrl(
  realtimeUrl: string | null,
  pageUrl: string,
  ticket: string,
): string {
  const url = new URL(realtimeUrl ?? '/v1/realtime', pageUrl);
  if (realtimeUrl === null) url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.search = '';
  url.searchParams.set('ticket', ticket);
  return url.href;
}
