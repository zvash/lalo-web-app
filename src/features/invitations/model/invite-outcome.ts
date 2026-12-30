import { ErrorCodes } from '@/shared/api';

export type InviteOutcome =
  /** The invitation is over for this tab: clear the token and show the text. */
  | { readonly kind: 'final'; readonly signOut: boolean; readonly openWorkspaces: boolean }
  /** The username is the problem: keep the token, show the error on the field. */
  | { readonly kind: 'username' }
  /** Something temporary: keep the token, offer "Try again". */
  | { readonly kind: 'retry' };

const FINAL = { kind: 'final', signOut: false, openWorkspaces: false } as const;

export function inviteOutcome(
  step: 'preview' | 'accept',
  error: { readonly code: string; readonly fieldErrors: readonly { readonly field: string }[] },
): InviteOutcome {
  switch (error.code) {
    case ErrorCodes.INVITATION_NOT_FOUND:
    case ErrorCodes.INVITATION_EXPIRED:
    case ErrorCodes.MEMBER_LIMIT_REACHED:
    case ErrorCodes.PROFILE_EMAIL_CONFLICT:
      return FINAL;
    case ErrorCodes.INVITATION_ALREADY_USED:
      return { ...FINAL, openWorkspaces: true };
    case ErrorCodes.INVITATION_EMAIL_MISMATCH:
      return { ...FINAL, signOut: true }; // TRD 10.5: "Sign in with the email address that got the invitation" + Sign out
    case ErrorCodes.USERNAME_TAKEN:
      return { kind: 'username' };
    case ErrorCodes.VALIDATION_FAILED: // on accept: the username; otherwise the token itself is bad
      return step === 'accept' && error.fieldErrors.some(({ field }) => field === 'username')
        ? { kind: 'username' }
        : FINAL;
    default:
      return { kind: 'retry' }; // network, 401, EMAIL_NOT_VERIFIED, 413, 429, 5xx and codes we do not know yet
  }
}
