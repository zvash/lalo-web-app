import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { withQuery } from '@/test/render-with-query';
import { useWorkspaceMutation, type WorkspaceVariables } from './use-workspace-mutation';
import { mutationKeys } from './query-keys';

it('TRD 7.4: a retry keeps the workspace where the action started', async () => {
  const { wrapper } = withQuery(vi.fn());
  const attempts: string[] = [];
  let fail!: (error: Error) => void;
  const first = new Promise<void>((_, reject) => {
    fail = reject;
  });
  const { result, rerender } = renderHook(
    (id: string) =>
      useWorkspaceMutation(id, {
        mutationKey: mutationKeys.openDirect(id),
        retry: 1,
        retryDelay: 0,
        mutationFn: async ({ workspaceId }: WorkspaceVariables<string>) => {
          attempts.push(workspaceId);
          if (attempts.length === 1) await first;
        },
      }),
    { initialProps: 'a', wrapper },
  );
  const pending = result.current.mutateAsync('person');
  await vi.waitFor(() => {
    expect(attempts).toEqual(['a']);
  });
  rerender('b');
  await act(async () => {
    fail(new Error('Retry'));
    await pending;
  });
  expect(attempts).toEqual(['a', 'a']);
});
