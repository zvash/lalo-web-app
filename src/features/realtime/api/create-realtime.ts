import type { MyWorkspace } from '@/shared/api';
import type { QueryClient } from '@tanstack/react-query';
import type { ApiClient } from '@/shared/api';
import type { ConnectionSnapshot } from '../model/connection-state';
import {
  browserClock,
  browserSignals,
  openBrowserSocket,
  realtimeSocketUrl,
} from '../transport/browser-ports';
import { RealtimeClient } from '../transport/realtime-client';
import {
  createDispatcher,
  createInvalidFrameHandler,
  type GroupLeftReason,
  type RemovalReason,
} from './dispatch';
import { startPolling } from './polling';
import { createReconciler } from './reconcile';
import { createTicketFetcher } from './ticket';

export interface RealtimeDeps {
  readonly api: ApiClient;
  readonly client: QueryClient;
  /** config.json `realtimeUrl` (TRD 10.2). */
  readonly realtimeUrl: string | null;
  readonly leaveWorkspace: (
    workspaceId: string,
    reason: RemovalReason,
    previous?: MyWorkspace,
  ) => void;
  readonly leaveConversation: (
    workspaceId: string,
    conversationId: string,
    reason: GroupLeftReason,
  ) => void | Promise<void>;
  /** session.revoked or 4001 (TRD 7.2.5): `auth.endSession('revoked')`. */
  readonly endSession: () => void;
  readonly reportError: (error: unknown) => void;
}

/** What the app holds (app/realtime): start, stop, the banner's store and "Try now". */
export interface RealtimeControl {
  readonly start: () => void;
  readonly stop: () => void;
  readonly retryNow: () => void;
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => ConnectionSnapshot;
}

/** Wire the browser ports, the API client and the cache into one RealtimeClient (plan section 4.3). */
export function createRealtime(deps: RealtimeDeps): RealtimeControl {
  const { api, client } = deps;
  const realtime = new RealtimeClient({
    fetchTicket: createTicketFetcher(api),
    openSocket: openBrowserSocket,
    socketUrl: (ticket) => realtimeSocketUrl(deps.realtimeUrl, window.location.href, ticket),
    clock: browserClock,
    random: Math.random,
    signals: browserSignals,
    dispatch: createDispatcher({
      api,
      client,
      leaveWorkspace: deps.leaveWorkspace,
      leaveConversation: deps.leaveConversation,
      onError: deps.reportError,
    }),
    reconcile: createReconciler({ api, client, leaveWorkspace: deps.leaveWorkspace }),
    onSessionEnded: deps.endSession,
    onInvalidFrame: createInvalidFrameHandler(client),
    onReconcileError: deps.reportError,
  });
  let stopPolling: (() => void) | null = null;
  return {
    start: () => {
      realtime.start();
      stopPolling ??= startPolling(client, realtime, browserClock);
    },
    stop: () => {
      stopPolling?.();
      stopPolling = null;
      realtime.stop();
    },
    retryNow: () => {
      realtime.retryNow();
    },
    subscribe: realtime.subscribe,
    getSnapshot: realtime.getSnapshot,
  };
}
