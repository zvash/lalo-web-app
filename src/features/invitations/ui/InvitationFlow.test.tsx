import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { withQuery } from '@/test/render-with-query';
import en from '@/shared/i18n/locales/en.json';
import { InvitationFlow } from './InvitationFlow';
it('ORG-06: preview isolates each name, shows expiry, and switches to Join after sign-in', async () => {
  const post: unknown[] = [];
  const { wrapper } = withQuery(async (req) => {
    if (req.method === 'GET')
      return Response.json({
        inviterName: 'Ali',
        organizationName: 'تیم',
        expiresAt: '2026-12-20T12:00:00Z',
      });
    post.push(await req.json());
    return Response.json({ code: 'INVITATION_EMAIL_MISMATCH' }, { status: 403 });
  });
  const final = vi.fn();
  const view = (signedIn: boolean) => (
    <InvitationFlow
      signedIn={signedIn}
      signIn={<button type="button">Sign in</button>}
      token={'a'.repeat(43)}
      onJoined={vi.fn()}
      onSignOut={vi.fn()}
      onFinal={final}
    />
  );
  const { rerender } = render(view(false), { wrapper });
  expect(await screen.findByText('Ali')).toHaveProperty('tagName', 'BDI');
  expect(screen.getByText('تیم')).toHaveProperty('tagName', 'BDI');
  expect(screen.getByText(/December/)).toBeVisible();
  expect(screen.getByRole('button')).toHaveTextContent('Sign in');
  rerender(view(true));
  const username = screen.getByLabelText(en.invite.username);
  fireEvent.change(username, { target: { value: 'x' } });
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByText(en.fields.username.SIZE)).toBeVisible();
  expect(post).toEqual([]);
  fireEvent.change(username, { target: { value: '' } });
  fireEvent.click(screen.getByRole('button'));
  await waitFor(() => {
    expect(final).toHaveBeenCalledOnce();
  });
  expect(post).toEqual([{}]);
  expect(await screen.findByRole('button', { name: en.auth.signOut })).toBeVisible();
});
