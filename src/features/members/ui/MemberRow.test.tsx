import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Profiler } from 'react';
import { withQuery } from '@/test/render-with-query';
import { writePeople } from '@/shared/api';
import { MemberRow } from './MemberRow';
import { usePerson } from './use-person';
function Other() {
  const person = usePerson('o', 'b');
  return <p>{person?.nickname}</p>;
}
it('ORG-07: a public row hides details and ignores unrelated names', async () => {
  const { wrapper, queryClient } = withQuery(vi.fn());
  const member = { userId: 'a', username: 'ali', nickname: null };
  writePeople(queryClient, 'o', [{ ...member, status: 'ACTIVE' }]);
  const count = vi.fn();
  render(
    <>
      <ul>
        <Profiler id="row" onRender={count}>
          <MemberRow
            workspaceId="o"
            member={member}
            isSelf={false}
            showDetails={false}
            canChangeRole={false}
            canMessage={false}
            messagePending={false}
            canRemove={false}
            formatDate={vi.fn()}
            onAction={vi.fn()}
          />
        </Profiler>
      </ul>
      <Other />
    </>,
    { wrapper },
  );
  expect(screen.getByRole('listitem')).toHaveTextContent(/^A@ali$/i);
  count.mockClear();
  writePeople(queryClient, 'o', [{ ...member, userId: 'b', nickname: 'Bee', status: 'ACTIVE' }]);
  await screen.findByText('Bee');
  expect(count).not.toHaveBeenCalled();
});
