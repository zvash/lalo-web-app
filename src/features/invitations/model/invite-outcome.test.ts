import { it, expect } from 'vitest';
import { inviteOutcome } from './invite-outcome';
it.each([
  'INVITATION_NOT_FOUND',
  'INVITATION_EXPIRED',
  'PROFILE_EMAIL_CONFLICT',
  'MEMBER_LIMIT_REACHED',
  'INVITATION_ALREADY_USED',
  'INVITATION_EMAIL_MISMATCH',
  'VALIDATION_FAILED',
])('ORG-05: %s ends the invitation', (code) => {
  expect(inviteOutcome('accept', { code, fieldErrors: [] })).toEqual({
    kind: 'final',
    openWorkspaces: code === 'INVITATION_ALREADY_USED',
    signOut: code === 'INVITATION_EMAIL_MISMATCH',
  });
});
it.each([
  'NETWORK_ERROR',
  'UNAUTHENTICATED',
  'EMAIL_NOT_VERIFIED',
  'PAYLOAD_TOO_LARGE',
  'RATE_LIMITED',
  'UNKNOWN',
])('ORG-05: keeps invitation for %s', (code) => {
  expect(inviteOutcome('preview', { code, fieldErrors: [] }).kind).toBe('retry');
});
it('ORG-05: keeps the invitation when the chosen username fails', () => {
  for (const code of ['USERNAME_TAKEN', 'VALIDATION_FAILED'])
    expect(inviteOutcome('accept', { code, fieldErrors: [{ field: 'username' }] }).kind).toBe(
      'username',
    );
  expect(inviteOutcome('preview', { code: 'VALIDATION_FAILED', fieldErrors: [] }).kind).toBe(
    'final',
  );
});
