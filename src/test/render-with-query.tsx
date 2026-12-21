import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiClientProvider, createApiClient, type ApiClientOptions } from '@/shared/api';
import { RealtimeContext } from '@/app/realtime/realtime-handle';
import { inertRealtime } from './realtime';

export function withQuery(fetch: NonNullable<ApiClientOptions['fetch']>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const client = createApiClient({ baseUrl: '/', fetch });
  const realtime = inertRealtime(); // F5: the shell reads the connection state (never connects in Vitest)
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <ApiClientProvider client={client}>
          <RealtimeContext value={realtime}>{children}</RealtimeContext>
        </ApiClientProvider>
      </QueryClientProvider>
    );
  }
  return { queryClient, wrapper: Wrapper };
}
