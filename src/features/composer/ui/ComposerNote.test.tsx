import { render, screen, act } from '@testing-library/react';
import { it, expect } from 'vitest';
import { onlineManager } from '@tanstack/react-query';
import en from '@/shared/i18n/locales/en.json';
import { ComposerNote } from './ComposerNote';
it('CHT-12: the peer-left note takes priority over offline', () => {
  const view = render(<ComposerNote peerLeft={false} />);
  try {
    act(() => {
      onlineManager.setOnline(false);
    });
    expect(screen.getByText(en.composer.offline)).toBeVisible();
    view.rerender(<ComposerNote peerLeft />);
    expect(screen.getByText(en.errors.PARTICIPANT_NOT_ACTIVE)).toBeVisible();
    expect(screen.queryByText(en.composer.offline)).toBeNull();
  } finally {
    act(() => {
      onlineManager.setOnline(true);
    });
  }
});
