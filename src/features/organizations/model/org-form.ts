import {
  codePoints,
  hasLineSeparator,
  isJavaBlank,
  normalizeMultiLine,
  normalizeSingleLine,
} from '@/shared/lib/text';
import { checkSlug, normalizeSlug } from './slug';

export const NAME_MAX = 100;
export const DESCRIPTION_MAX = 500;

/** A problem in the server's terms (backend TRD 9.4): one shape for client checks and Problem Details. */
export interface FieldProblem {
  readonly field: string;
  readonly reason: string;
}
export interface OrgFormValues {
  readonly name: string;
  readonly slug: string;
  readonly description: string;
}
export interface CreateOrgBody {
  readonly name: string;
  readonly slug: string;
  readonly description: string | null;
}
/** Only changed fields. `description: ''` clears it; `null` would be ignored (backend TRD 9.2). */
export interface UpdateOrgPatch {
  readonly name?: string;
  readonly slug?: string;
  readonly description?: string;
}
interface OrgSnapshot {
  readonly name: string;
  readonly slug: string;
  readonly description: string | null;
}

export function toCreateBody(values: OrgFormValues): CreateOrgBody {
  const description = normalizeMultiLine(values.description);
  return {
    name: normalizeSingleLine(values.name),
    slug: normalizeSlug(values.slug),
    description: isJavaBlank(description) ? null : description,
  };
}

export function toUpdatePatch(
  current: OrgSnapshot,
  values: OrgFormValues,
  canEditSlug: boolean,
): UpdateOrgPatch {
  const next = toCreateBody(values);
  const description = next.description ?? '';
  return {
    ...(next.name !== current.name ? { name: next.name } : {}),
    ...(canEditSlug && next.slug !== current.slug ? { slug: next.slug } : {}),
    ...(description !== (current.description ?? '') ? { description } : {}),
  };
}

/** Client checks, in the order the server reports them. Fields that are absent are not checked. */
export function checkOrgFields(body: {
  readonly name?: string;
  readonly slug?: string;
  readonly description?: string | null;
}): FieldProblem[] {
  const problems: FieldProblem[] = [];
  if (body.name !== undefined) {
    if (isJavaBlank(body.name)) problems.push({ field: 'name', reason: 'NOT_BLANK' });
    else if (codePoints(body.name) > NAME_MAX) problems.push({ field: 'name', reason: 'SIZE' });
    else if (hasLineSeparator(body.name)) problems.push({ field: 'name', reason: 'PATTERN' });
  }
  if (body.slug !== undefined) {
    const reason = checkSlug(body.slug);
    if (reason !== null) problems.push({ field: 'slug', reason });
  }
  if (typeof body.description === 'string' && codePoints(body.description) > DESCRIPTION_MAX) {
    problems.push({ field: 'description', reason: 'SIZE' });
  }
  return problems;
}
