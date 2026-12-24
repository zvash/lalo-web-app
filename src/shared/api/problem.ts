import { retryAfterMs } from '@/shared/lib/backoff';

/**
 * Problem Details (RFC 9457) as the backend sends them (backend TRD 9.4, 9.5).
 *
 * The UI decides what to do from `status` and `code`, never from `title` or `detail`.
 * `code` is a stable string; new codes can appear at any time, so every switch on a code
 * needs a default branch.
 */
export interface FieldViolation {
  readonly field: string;
  readonly reason: string;
  readonly message: string;
}

export interface ProblemBody {
  readonly type?: string;
  readonly title?: string;
  readonly status?: number;
  readonly detail?: string;
  readonly code?: string;
  readonly traceId?: string;
  readonly errors?: readonly FieldViolation[];
}

/** Codes the web app reacts to. Keep in sync with backend TRD 9.5. */
export const ErrorCodes = {
  // src/shared/api/problem.ts — add to ErrorCodes
  /** 422 on POST /direct: the person is not an active member (backend TRD 9.5). */
  NOT_ACTIVE_MEMBERS: 'NOT_ACTIVE_MEMBERS',

  CANNOT_REMOVE_SELF: 'CANNOT_REMOVE_SELF',
  MEMBER_NOT_FOUND: 'MEMBER_NOT_FOUND',
  LAST_OWNER: 'LAST_OWNER',
  INVITATION_NOT_PENDING: 'INVITATION_NOT_PENDING',
  INVITATION_SEND_LIMIT: 'INVITATION_SEND_LIMIT',
  INVITATION_BATCH_TOO_LARGE: 'INVITATION_BATCH_TOO_LARGE',

  SLUG_TAKEN: 'SLUG_TAKEN',
  IDEMPOTENCY_KEY_REUSED: 'IDEMPOTENCY_KEY_REUSED',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  /** Backend change order 1 (membership names); the F3 forms show it. */
  USERNAME_TAKEN: 'USERNAME_TAKEN',
  /** Our own code for status 0: the request did not reach the server. */
  NETWORK_ERROR: 'NETWORK_ERROR',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  RATE_LIMITED: 'RATE_LIMITED',
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  PROFILE_EMAIL_CONFLICT: 'PROFILE_EMAIL_CONFLICT',
  ORGANIZATION_NOT_FOUND: 'ORGANIZATION_NOT_FOUND',
  NOT_A_MEMBER: 'NOT_A_MEMBER',
  CONVERSATION_NOT_FOUND: 'CONVERSATION_NOT_FOUND',
  PARTICIPANT_NOT_ACTIVE: 'PARTICIPANT_NOT_ACTIVE',
  MESSAGE_NOT_FOUND: 'MESSAGE_NOT_FOUND',
  MESSAGE_DELETED: 'MESSAGE_DELETED',
  INVITATION_NOT_FOUND: 'INVITATION_NOT_FOUND',
  INVITATION_EXPIRED: 'INVITATION_EXPIRED',
  INVITATION_ALREADY_USED: 'INVITATION_ALREADY_USED',
  INVITATION_EMAIL_MISMATCH: 'INVITATION_EMAIL_MISMATCH',
  MEMBER_LIMIT_REACHED: 'MEMBER_LIMIT_REACHED',
  REALTIME_UNAVAILABLE: 'REALTIME_UNAVAILABLE',
  /** F6: group errors (backend TRD 9.5, milestone 14). */
  NOT_A_GROUP: 'NOT_A_GROUP',
  NOT_GROUP_CREATOR: 'NOT_GROUP_CREATOR',
  NOT_A_GROUP_MEMBER: 'NOT_A_GROUP_MEMBER',
  REMOVED_BY_CREATOR: 'REMOVED_BY_CREATOR',
  GROUP_FULL: 'GROUP_FULL',
  IDEMPOTENCY_KEY_IN_USE: 'IDEMPOTENCY_KEY_IN_USE',
  /** F8: the search engine is down (503, backend TRD 9.5). Reads retry it (TRD 7.3). */
  SEARCH_UNAVAILABLE: 'SEARCH_UNAVAILABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type KnownErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

/** Thrown for every non-2xx API response and for network failures. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly traceId: string | null;
  readonly fieldErrors: readonly FieldViolation[];
  /** Milliseconds from the Retry-After header, when the server sent one. */
  readonly retryAfterMs: number | null;

  constructor(init: {
    status: number;
    code: string;
    title: string;
    traceId?: string | null;
    fieldErrors?: readonly FieldViolation[];
    retryAfterMs?: number | null;
    cause?: unknown;
  }) {
    // Keep the message free of user data: it can reach logs.
    super(`${String(init.status)} ${init.code}: ${init.title}`, { cause: init.cause });
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.traceId = init.traceId ?? null;
    this.fieldErrors = init.fieldErrors ?? [];
    this.retryAfterMs = init.retryAfterMs ?? null;
  }

  /** Status 0 means the request did not reach the server (offline, DNS, CORS, abort). */
  get isNetworkError(): boolean {
    return this.status === 0;
  }

  is(code: KnownErrorCode): boolean {
    return this.code === code;
  }
}

function isProblemBody(value: unknown): value is ProblemBody {
  return typeof value === 'object' && value !== null;
}

export function apiErrorFromResponse(response: Response, body: unknown): ApiError {
  const problem: ProblemBody = isProblemBody(body) ? body : {};
  return new ApiError({
    status: response.status,
    code: typeof problem.code === 'string' ? problem.code : `HTTP_${String(response.status)}`,
    title: typeof problem.title === 'string' ? problem.title : response.statusText,
    traceId: typeof problem.traceId === 'string' ? problem.traceId : null,
    fieldErrors: Array.isArray(problem.errors) ? problem.errors : [],
    retryAfterMs: retryAfterMs(response.headers.get('Retry-After')),
  });
}

export function networkError(cause: unknown): ApiError {
  return new ApiError({ status: 0, code: ErrorCodes.NETWORK_ERROR, title: 'Network error', cause });
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
