import type { FieldViolation } from '@/shared/api';
import { codePoints, hasLineSeparator, isJavaBlank, normalizeSingleLine } from '@/shared/lib/text';

/** GRP-02, backend TRD 12.7: a single-line name of 1–80 code points after normalization (Cc removed, NFC, trimmed). */
export const GROUP_NAME_MAX = 80;
/** GRP-03 (Q5): the default limit `comms.chat.groups.max-members`, creator included. The server decides (GROUP_FULL). */
export const GROUP_MAX_MEMBERS = 100;
/** Create: at least 1 and at most 99 other people (backend TRD 8.5). */
export const CREATE_MAX_PEOPLE = GROUP_MAX_MEMBERS - 1;
/** Add: 1–50 people per request (backend TRD 8.6, AddMembersRequest maxItems). */
export const ADD_MAX_PEOPLE = 50;

export type GroupNameProblem = 'NOT_BLANK' | 'SIZE' | 'PATTERN';

/** The value the server would store (backend Text.singleLine), so the request carries exactly that. */
export const normalizeGroupName = normalizeSingleLine;

/** Client checks in the server's order and terms (backend TRD 9.4). The server stays the authority. */
export function checkGroupName(name: string): GroupNameProblem | null {
  if (isJavaBlank(name)) return 'NOT_BLANK';
  if (codePoints(name) > GROUP_NAME_MAX) return 'SIZE';
  if (hasLineSeparator(name)) return 'PATTERN';
  return null;
}

/**
 * Backend TRD 9.4: group admission errors (422 NOT_ACTIVE_MEMBERS, 403 REMOVED_BY_CREATOR) name each rejected entry
 * by its position: `memberIds[2]` is the third ID of the request. Map them back to people, so the dialog can mark
 * those chips. `ids` must be the list that was SENT (the attempt's body), not the current selection.
 */
export function problemsByPerson(
  errors: readonly FieldViolation[],
  field: 'memberIds' | 'userIds',
  ids: readonly string[],
): ReadonlyMap<string, string> {
  const result = new Map<string, string>();
  const pattern = new RegExp(`^${field}\\[(\\d+)\\]$`, 'u');
  for (const error of errors) {
    const index = pattern.exec(error.field)?.[1];
    const id = index === undefined ? undefined : ids[Number(index)];
    if (id !== undefined && !result.has(id)) result.set(id, error.reason);
  }
  return result;
}

/** GRP-10 (Q11): which note the leave confirmation shows. */
export type LeaveNote = 'last' | 'creator' | null;
export function leaveNote(input: {
  readonly isCreator: boolean;
  readonly memberCount: number;
}): LeaveNote {
  if (input.memberCount <= 1) return 'last'; // the group closes (GRP-10, GRP-24)
  return input.isCreator ? 'creator' : null; // the role moves to the longest member
}

/** Add or remove one person; never more than `max`, never twice (backend TRD 12.7: distinct IDs). */
export function toggleChoice(
  selected: readonly string[],
  userId: string,
  max: number,
): readonly string[] {
  if (selected.includes(userId)) return selected.filter((id) => id !== userId);
  return selected.length >= max ? selected : [...selected, userId];
}
