import { unwrap, type LaloApiClient } from '@/shared/api';
import type { FetchTicket } from '../transport/ports';

/**
 * POST /v1/realtime/tickets (backend TRD 9.2, 10.1). Through the one API client: the bearer token and the single
 * refresh after a 401 come from its middleware. No automatic retry here (TRD 7.3): the state machine decides.
 */
export function createTicketFetcher(api: LaloApiClient): FetchTicket {
  return (signal) => unwrap(api.POST('/v1/realtime/tickets', { signal }));
}
