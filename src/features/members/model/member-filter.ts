import type { MemberStatus } from '@/shared/api';
export type StatusChoice = 'ACTIVE' | 'LEFT' | 'REMOVED' | 'ALL';
const CHOICES: readonly StatusChoice[] = ['ACTIVE', 'LEFT', 'REMOVED', 'ALL'];

/** Members cannot filter (the server would answer 403): always the server default. Others: ACTIVE by default. */
export function statusChoice(param: string | null, canFilter: boolean): StatusChoice | null {
  if (!canFilter) return null;
  return CHOICES.find((choice) => choice === param) ?? 'ACTIVE';
}
export function memberFilter(choice: StatusChoice | null): Readonly<{ status?: MemberStatus }> {
  return choice === null || choice === 'ALL' ? {} : { status: choice };
}
