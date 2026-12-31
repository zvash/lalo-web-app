import { useCallback } from 'react';
import { useMutation, type UseMutationOptions, type MutateOptions } from '@tanstack/react-query';

export interface WorkspaceVariables<T> {
  readonly workspaceId: string;
  readonly input: T;
}

// Bind at submission. A queued write or retry keeps its original workspace even after navigation.
export function useWorkspaceMutation<Data, Input = void, Context = unknown>(
  workspaceId: string,
  options: UseMutationOptions<Data, Error, WorkspaceVariables<Input>, Context>,
) {
  const result = useMutation(options);
  const { mutate, mutateAsync } = result;
  type Callbacks = MutateOptions<Data, Error, WorkspaceVariables<Input>, Context>;
  const submit = useCallback(
    (input: Input, callbacks?: Callbacks) => {
      mutate({ workspaceId, input }, callbacks);
    },
    [mutate, workspaceId],
  );
  const submitAsync = useCallback(
    (input: Input, callbacks?: Callbacks) => mutateAsync({ workspaceId, input }, callbacks),
    [mutateAsync, workspaceId],
  );
  return { ...result, mutate: submit, mutateAsync: submitAsync };
}
