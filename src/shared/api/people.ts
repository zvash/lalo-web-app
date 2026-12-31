import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { GroupMember, Member } from './index';
import { queryKeys } from './query-keys';

/** How a person appears inside one organization (TRD 8.11). Never profile names. */
export interface PersonName {
  readonly userId: string;
  readonly username: string | null; // null for people who left (history, F4)
  readonly nickname: string | null;
  /** ACTIVE or REMOVED; DELETED from backend milestone 20. Clients accept new values. */
  readonly status: string;
}
export type People = Readonly<Record<string, PersonName>>;
export const NO_PEOPLE: People = Object.freeze({});

/**
 * The response that arrived last wins (D3). Unchanged people keep their object, and the result is `current` itself
 * when nothing changed, so `select` in the rows sees no change and nothing re-renders (TRD 8.7).
 */
export function mergePeople(current: People, incoming: readonly PersonName[]): People {
  let next: Record<string, PersonName> | null = null;
  for (const person of incoming) {
    const userId = person.userId.toLowerCase(); // TRD 7.10
    const old = (next ?? current)[userId];
    if (
      old?.status === person.status &&
      old.nickname === person.nickname &&
      old.username === person.username
    )
      continue;
    next ??= { ...current };
    next[userId] = { ...person, userId };
  }
  return next ?? current;
}

/** The entry is never fetched. If someone invalidates the ['workspace', workspaceId] prefix, it keeps what it has. */
export function peopleQuery(workspaceId: string) {
  return queryOptions({
    queryKey: queryKeys.people(workspaceId),
    queryFn: ({ client, queryKey }) => client.getQueryData<People>(queryKey) ?? NO_PEOPLE,
    staleTime: Infinity,
  });
}

export function writePeople(
  client: QueryClient,
  workspaceId: string,
  incoming: readonly PersonName[],
): void {
  if (incoming.length === 0) return;
  client.setQueryData<People>(queryKeys.people(workspaceId), (current) =>
    mergePeople(current ?? NO_PEOPLE, incoming),
  );
}

/** After a removal: keep the names, change the status (rows then show "Removed member", TRD 8.11). */
export function markRemoved(client: QueryClient, workspaceId: string, userId: string): void {
  const current = client.getQueryData<People>(queryKeys.people(workspaceId))?.[
    userId.toLowerCase()
  ];
  writePeople(client, workspaceId, [
    {
      userId,
      username: current?.username ?? null,
      nickname: current?.nickname ?? null,
      status: 'REMOVED',
    },
  ]);
}

/** A member row as a person: LEFT and REMOVED are both "not active" (TRD 8.11). Members see ACTIVE rows only. */
export function personOfMember(member: Member): PersonName {
  const status =
    member.details === undefined || member.details.status === 'ACTIVE' ? 'ACTIVE' : 'REMOVED';
  return { userId: member.userId, username: member.username, nickname: member.nickname, status };
}

/** F6: a group member row as a person (backend TRD 9.2: REMOVED with null names for a pending organization exit). */
export function personOfGroupMember(member: GroupMember): PersonName {
  return {
    userId: member.userId,
    username: member.username,
    nickname: member.nickname,
    status: member.status,
  };
}
