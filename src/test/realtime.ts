import { createRealtimeHandle } from '@/app/realtime/realtime-handle';

/** A real-time handle that never connects: for component tests that render the signed-in shell (F5). */
export const inertRealtime = () => createRealtimeHandle(() => new Promise(() => undefined));
