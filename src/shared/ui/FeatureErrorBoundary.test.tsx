import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ApiError } from '@/shared/api';
import { reportError } from '@/shared/lib/report-error';
import en from '@/shared/i18n/locales/en.json';
import { FeatureErrorBoundary } from './FeatureErrorBoundary';

function setup() {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  let failed = true;
  function Child() {
    if (failed) throw new Error('olivia@acme.test');
    return <span>Recovered</span>;
  }
  const view = (key: string) => (
    <>
      <span>Sibling</span>
      <FeatureErrorBoundary area="sidebar" resetKey={key}>
        <Child />
      </FeatureErrorBoundary>
    </>
  );
  const { rerender } = render(view('a'), { onCaughtError: vi.fn() });
  failed = false;
  return {
    log,
    changeRoute: () => {
      rerender(view('b'));
    },
  };
}
it('TRD 8.9: a failing area shows its fallback and the rest keeps working', () => {
  setup();
  expect(screen.getByRole('alert')).toHaveTextContent(en.errorBoundary.feature);
  expect(screen.getByText('Sibling')).toBeVisible();
});
it('TRD 8.9: Try again renders the area again', () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: en.common.retry }));
  expect(screen.getByText('Recovered')).toBeVisible();
});
it('TRD 8.9: a new resetKey clears the fallback', () => {
  setup().changeRoute();
  expect(screen.getByText('Recovered')).toBeVisible();
});
it('TRD 10.8: the report has the area and the error name but not the message', () => {
  const { log } = setup();
  expect(log.mock.calls).toEqual([['UI error', { area: 'sidebar', name: 'Error' }]]);
  reportError(
    new ApiError({ status: 403, code: 'FORBIDDEN', traceId: 'abc', title: 'private@example.test' }),
    'route',
  );
  expect(log).toHaveBeenLastCalledWith('UI error', {
    area: 'route',
    name: 'ApiError',
    code: 'FORBIDDEN',
    traceId: 'abc',
  });
  expect(JSON.stringify(log.mock.calls)).not.toContain('@');
});
