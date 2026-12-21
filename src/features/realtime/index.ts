// Public API of the real-time feature (TRD 7.8). Import only from here (TRD 6.2).
export {
  decideAfterClose,
  SLOW_RETRY_MS,
  type CloseContext,
  type ReconnectAction,
} from './model/close-policy';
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
export { RealtimeClient, type RealtimeClientDeps } from './transport/realtime-client';
export { createRealtime, type RealtimeControl, type RealtimeDeps } from './api/create-realtime';
export type { GroupLeftReason, RemovalReason } from './api/dispatch';
export { ConnectionBanner } from './ui/ConnectionBanner';
