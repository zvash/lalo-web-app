import { it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import i18next from 'i18next';
import { createNotificationStore } from '@/shared/lib/notifications';
import en from '@/shared/i18n/locales/en.json';
import { NotificationArea } from './NotificationArea';

it('TRD 8.8: the area is a status region before any notice', () => {
  render(<NotificationArea />);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});
it('TRD 8.4: a name inside a notice is isolated with bdi', () => {
  const store = createNotificationStore();
  i18next.addResource('en', 'translation', 'shell.messages', 'Messages in <name>{{org}}</name>');
  try {
    const org = 'شرکت آکمه';
    store.notify({ kind: 'info', key: 'shell.messages', values: { org } });
    render(<NotificationArea store={store} />);
    expect(screen.getByText(org, { selector: 'bdi' })).toBeVisible();
  } finally {
    i18next.addResource('en', 'translation', 'shell.messages', 'Messages in {{name}}');
  }
});
it('TRD 8.8: Dismiss removes the notice', () => {
  const store = createNotificationStore();
  store.notify({ kind: 'error', key: 'errors.FORBIDDEN' });
  render(<NotificationArea store={store} />);
  fireEvent.click(screen.getByRole('button', { name: en.notifications.dismiss }));
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});
