import { afterEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConnectionBanner } from './ConnectionBanner';
import type { ConnectionSnapshot } from '../model/connection-state';

const NOW = Date.parse('2026-12-21T10:00:00Z');
afterEach(() => {
  vi.useRealTimers();
});
const snapshot = (over: Partial<ConnectionSnapshot>): ConnectionSnapshot => ({
  phase: 'waiting',
  status: 'reconnecting',
  retryAt: NOW + 12_000,
  reason: 'closed-1006',
  downSince: NOW - 5_000,
  ...over,
});

it('Q8: "Reconnecting", a visual countdown and "Try now"', async () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  const onRetry = vi.fn();
  render(<ConnectionBanner snapshot={snapshot({})} onRetry={onRetry} />);
  expect(screen.getByText('Live updates paused. Reconnecting…')).toBeInTheDocument();
  expect(screen.getByText('Next try in 12 s')).toHaveAttribute('aria-hidden', 'true');
  await userEvent.click(screen.getByRole('button', { name: 'Try now' }));
  expect(onRetry).toHaveBeenCalledOnce();
});

it('TRD 7.8.3: 4003 says why live updates stopped', () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  render(
    <ConnectionBanner snapshot={snapshot({ reason: 'too-many-sessions' })} onRetry={vi.fn()} />,
  );
  expect(screen.getByText(/open in too many tabs or devices/)).toBeInTheDocument();
});

it('Q8: nothing during the first 3 s of a reconnect', () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  const { container } = render(
    <ConnectionBanner snapshot={snapshot({ downSince: NOW - 1_000 })} onRetry={vi.fn()} />,
  );
  expect(container).toBeEmptyDOMElement();
});
