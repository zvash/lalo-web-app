import { codePoints, hasLineSeparator, isJavaBlank, normalizeSingleLine } from '@/shared/lib/text';

const NAME_MAX = 100;
export interface ProfileFormValues {
  readonly fullName: string;
  readonly displayName: string;
  readonly timeZone: string;
}
/** PATCH /v1/me body: only changed fields (missing fields stay unchanged on the server). Never `locale` (Q1). */
export interface MePatch {
  readonly fullName?: string;
  readonly displayName?: string;
  readonly timeZone?: string;
}

export function toMePatch(current: ProfileFormValues, values: ProfileFormValues): MePatch {
  const fullName = normalizeSingleLine(values.fullName);
  const displayName = normalizeSingleLine(values.displayName);
  return {
    ...(fullName !== current.fullName ? { fullName } : {}),
    ...(displayName !== current.displayName ? { displayName } : {}),
    ...(values.timeZone !== current.timeZone ? { timeZone: values.timeZone } : {}),
  };
}

export function checkProfileFields(patch: MePatch): { field: string; reason: string }[] {
  const problems: { field: string; reason: string }[] = [];
  for (const field of ['fullName', 'displayName'] as const) {
    const value = patch[field];
    if (value === undefined) continue;
    if (isJavaBlank(value)) problems.push({ field, reason: 'NOT_BLANK' });
    else if (codePoints(value) > NAME_MAX) problems.push({ field, reason: 'SIZE' });
    else if (hasLineSeparator(value)) problems.push({ field, reason: 'PATTERN' });
  }
  return problems;
}
