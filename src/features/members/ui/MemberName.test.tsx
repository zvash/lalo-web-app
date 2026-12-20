import { Profiler } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { writePeople } from '@/shared/api';
import { usePerson } from './use-person';
import { MemberName } from './MemberName';
function Name({ id }: { id: string }) {
  const person = usePerson('o', id);
  return person && <MemberName person={person} />;
}
it('ORG-19: only subscribers to a changed person render their new name', async () => {
  const client = new QueryClient();
  const p = { userId: 'a', username: 'ali', nickname: null, status: 'ACTIVE' };
  writePeople(client, 'o', [p, { ...p, userId: 'b', username: 'bea' }]);
  const renderOther = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <Name id="a" />
      <Name id="A" />
      <Profiler id="other" onRender={renderOther}>
        <Name id="b" />
      </Profiler>
    </QueryClientProvider>,
  );
  expect(screen.getAllByText('@ali')[0]).toHaveAttribute('dir', 'ltr');
  renderOther.mockClear();
  writePeople(client, 'o', [{ ...p, nickname: 'احمد' }]);
  const names = await screen.findAllByText('احمد');
  expect(names).toHaveLength(2);
  expect(names[0]).toHaveAttribute('dir', 'auto');
  expect(renderOther).not.toHaveBeenCalled();
});
