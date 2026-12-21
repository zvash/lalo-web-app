import { isApiError } from '@/shared/api';

/**
 * The one place that logs UI errors (TRD 8.9, 10.8). Only safe fields: the area, the error name, and for API
 * errors the code and traceId. Never `error.message`: it can contain user data.
 */
export function reportError(
  error: unknown,
  area: 'route' | 'root' | 'sidebar' | 'main' | 'realtime',
): void {
  const name = error instanceof Error ? error.name : typeof error;
  const api = isApiError(error) ? { code: error.code, traceId: error.traceId } : {};
  console.error('UI error', { area, name, ...api });
}
