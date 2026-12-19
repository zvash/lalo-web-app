import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { meQuery } from '@/features/profile';
import { EmailNotVerifiedScreen, ProfileConflictScreen } from '@/features/auth';
import { isApiError, ErrorCodes, useApiClient } from '@/shared/api';
import { LoadingScreen } from './LoadingScreen';
export function SignedInGate({ children }: { children: ReactNode }) {
  const api = useApiClient();
  const me = useQuery(meQuery(api));
  if (me.isPending) return <LoadingScreen />;
  if (me.isError) {
    const error = me.error;
    if (isApiError(error) && error.is(ErrorCodes.EMAIL_NOT_VERIFIED))
      return <EmailNotVerifiedScreen />;
    if (isApiError(error) && error.is(ErrorCodes.PROFILE_EMAIL_CONFLICT))
      return <ProfileConflictScreen />;
    throw error; // also 404 NOT_FOUND (Q11): RouteErrorPage shows "Something went wrong" with the trace ID (C10)
  }
  return children;
}
