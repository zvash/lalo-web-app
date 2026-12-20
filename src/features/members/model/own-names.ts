import { codePoints, hasLineSeparator, normalizeSingleLine } from '@/shared/lib/text';
import { checkUsername, normalizeUsername } from '@/shared/lib/username';
import { NICKNAME_MIN_VISIBLE, visibleCount } from './member-label';

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 100;

export interface FieldProblem {
  readonly field: string;
  readonly reason: string;
}

/** Text.singleLine; an empty result clears the nickname (ORG-18). */
export function normalizeNickname(raw: string): string {
  return normalizeSingleLine(raw);
}

export function checkNickname(nickname: string): 'SIZE' | 'PATTERN' | 'VISIBLE' | null {
  if (nickname === '') return null; // clears it
  if (hasLineSeparator(nickname)) return 'PATTERN';
  const length = codePoints(nickname); // the server counts code points after NFC
  if (length < NICKNAME_MIN || length > NICKNAME_MAX) return 'SIZE';
  // Q6: a client rule (backend TRD 9.2). The server would store it, but every app shows @username instead.
  return visibleCount(nickname) < NICKNAME_MIN_VISIBLE ? 'VISIBLE' : null;
}

export interface OwnNames {
  readonly username: string;
  readonly nickname: string | null;
}
export interface NamesFormValues {
  readonly username: string;
  readonly nickname: string;
}
/** Only changed fields (omitted fields stay, backend TRD 9.2). `nickname: ''` clears it. */
export interface NamesPatch {
  readonly username?: string;
  readonly nickname?: string;
}

export function toNamesPatch(current: OwnNames, values: NamesFormValues): NamesPatch {
  const username = normalizeUsername(values.username);
  const nickname = normalizeNickname(values.nickname);
  return {
    ...(username !== current.username ? { username } : {}),
    ...(nickname !== (current.nickname ?? '') ? { nickname } : {}),
  };
}

export function checkNames(patch: NamesPatch): FieldProblem[] {
  const problems: FieldProblem[] = [];
  const username = patch.username === undefined ? null : checkUsername(patch.username);
  if (username !== null) problems.push({ field: 'username', reason: username });
  const nickname = patch.nickname === undefined ? null : checkNickname(patch.nickname);
  if (nickname !== null) problems.push({ field: 'nickname', reason: nickname });
  return problems;
}
