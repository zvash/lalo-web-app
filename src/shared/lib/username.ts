import { trimAndFoldAscii } from './text';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 32;
const USERNAME_PATTERN = /^[a-z0-9]+([._-][a-z0-9]+)*$/;

/** Usernames.normalize. */
export const normalizeUsername = trimAndFoldAscii;

/** The first rule a normalized username breaks, or null. */
export function checkUsername(username: string): 'SIZE' | 'PATTERN' | null {
  if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) return 'SIZE';
  return USERNAME_PATTERN.test(username) ? null : 'PATTERN';
}
