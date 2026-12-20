import type { Role } from './fake-api';
// e2e/support/people.ts — the fake Acme Design follows the seed (section 2.5)
export type MemberStatus = 'ACTIVE' | 'LEFT' | 'REMOVED';
export interface FakeMember {
  userId: string;
  username: string;
  nickname: string | null;
  role: Role;
  status: MemberStatus;
  email: string;
  joinedAt: string;
  endedAt: string | null;
}
export const ME_ID = '00000000-0000-4000-8000-100000000004'; // the FakeApi profile (Mehmet)
export function acmeMembers(myRole: Role): FakeMember[] {
  const member = (
    n: number,
    username: string,
    nickname: string | null,
    role: Role,
    status: MemberStatus = 'ACTIVE',
  ): FakeMember => ({
    userId: `00000000-0000-4000-8000-10000000000${String(n)}`,
    username,
    nickname,
    role,
    status,
    email: `${username}@acme.test`,
    joinedAt: `2026-12-0${String(n)}T09:00:00Z`,
    endedAt: status === 'ACTIVE' ? null : '2026-12-10T09:00:00Z',
  });
  return [
    member(1, 'olivia', 'Olivia', 'OWNER'),
    member(2, 'ahmed', 'احمد', 'ADMIN'),
    member(3, 'sara', 'Sara', 'MEMBER'),
    member(4, 'mehmet', null, myRole), // me
    member(5, 'ines', null, 'MEMBER', 'LEFT'),
  ];
}
