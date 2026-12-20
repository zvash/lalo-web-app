import { render, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import type { Invitation } from '@/shared/api';
import en from '@/shared/i18n/locales/en.json';
import { InvitationRow } from './InvitationRow';
it('ORG-04: status, role and cooldown control invitation actions', () => {
  const item: Invitation = {
    id: 'a',
    status: 'PENDING',
    role: 'ADMIN',
    invitedBy: 'b',
    createdAt: '',
    lastSentAt: '',
    email: 'a@b.test',
    acceptedAt: null,
    acceptedBy: null,
    expiresAt: '',
  };
  const view = (role: 'OWNER' | 'ADMIN', status: Invitation['status'], cooldown?: number) => (
    <ul>
      <InvitationRow
        item={{ ...item, status }}
        date={vi.fn()}
        myRole={role}
        cooldown={cooldown}
        limited={false}
        busy={false}
        onRevoke={vi.fn()}
        onResend={vi.fn()}
      />
    </ul>
  );
  const { rerender } = render(view('OWNER', 'PENDING'));
  expect(screen.getAllByRole('button')).toHaveLength(2);
  rerender(view('ADMIN', 'PENDING'));
  expect(screen.queryByText(en.invitations.resend)).toBeNull();
  rerender(view('OWNER', 'PENDING', 1));
  expect(screen.getByText(en.invitations.resend)).toBeDisabled();
  expect(screen.getByRole('status')).toHaveTextContent(en.invitations.cooldown_one);
  for (const status of ['EXPIRED', 'REVOKED', 'ACCEPTED'] as const) {
    rerender(view('OWNER', status));
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  }
});
