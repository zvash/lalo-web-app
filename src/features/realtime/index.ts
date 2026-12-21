// Public API of the real-time feature (TRD 7.8). Milestone F5 adds the ticket flow, the
// connection state machine (src/features/realtime/transport/) and the event dispatcher.
export {
  decideAfterClose,
  SLOW_RETRY_MS,
  type CloseContext,
  type ReconnectAction,
} from './model/close-policy';
export type {
  Clock,
  FetchTicket,
  LifecycleHandlers,
  LifecycleSignals,
  OpenSocket,
  RealtimeSocket,
  SocketCallbacks,
  TimerHandle,
} from './transport/ports';
export {
  bannerOf,
  BANNER_GRACE_MS,
  POLL_AFTER_MS,
  type Banner,
  type BannerKind,
  type ConnectionPhase,
  type ConnectionSnapshot,
  type ConnectionStatus,
} from './model/connection-state';
export { RealtimeClient, type RealtimeClientDeps } from './transport/realtime-client';
