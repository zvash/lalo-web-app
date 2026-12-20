import { ErrorCodes, isApiError } from '@/shared/api';
import en from './locales/en.json';

/**
 * Error texts (TRD 7.3, 8.10). The UI never shows the server's `title`, `detail` or field `message`: it picks
 * a catalog text by the stable `code` (and by `field` + `reason` for field problems). The backend can add
 * codes at any time, so an unknown code falls back to the text of its status family.
 */
type Catalog = typeof en;
type FieldName = keyof Catalog['fields'];
export type ErrorCodeKey = `errors.${keyof Catalog['errors']}`;
export type ErrorTextKey = ErrorCodeKey | 'errorFallback.client' | 'errorFallback.server';
export type FieldErrorKey =
  | { [F in FieldName]: `fields.${F}.${keyof Catalog['fields'][F] & string}` }[FieldName]
  | 'fieldFallback';

const CODE_KEYS = new Set<string>(Object.keys(en.errors).map((code) => `errors.${code}`));
const FIELD_KEYS = new Set<string>(
  Object.entries(en.fields).flatMap(([field, reasons]) =>
    Object.keys(reasons).map((reason) => `fields.${field}.${reason}`),
  ),
);
// Type guards instead of casts: the key is typed only after the catalog confirmed it (C15).
const isErrorCodeKey = (key: string): key is ErrorCodeKey => CODE_KEYS.has(key);
const isFieldErrorKey = (key: string): key is FieldErrorKey => FIELD_KEYS.has(key);

export function errorKey(error: unknown): ErrorTextKey {
  if (!isApiError(error)) return 'errorFallback.server'; // a bug in our code, not the person's fault
  const key = `errors.${error.code}`;
  if (isErrorCodeKey(key)) return key; // includes errors.NETWORK_ERROR for status 0
  return error.status >= 500 ? 'errorFallback.server' : 'errorFallback.client';
}

export function fieldErrorKey(field: string, reason: string): FieldErrorKey {
  const key = `fields.${field}.${reason}`;
  return isFieldErrorKey(key) ? key : 'fieldFallback';
}

export type FieldErrors = Readonly<Partial<Record<string, FieldErrorKey>>>;

/** One key per field; the first problem of a field wins (the server sorts by field, then reason). */
export function fieldErrorsOf(
  problems: readonly { readonly field: string; readonly reason: string }[],
): FieldErrors {
  const errors: Record<string, FieldErrorKey> = {};
  for (const { field, reason } of problems) errors[field] ??= fieldErrorKey(field, reason);
  return errors;
}

/**
 * The server's field problems in the same terms: 400 VALIDATION_FAILED → its `errors`; a code that belongs to
 * one field (`{ SLUG_TAKEN: 'slug' }`) → that field, with the code as reason. Anything else → [] (form-level).
 */
export function serverFieldProblems(
  error: unknown,
  codeFields: Readonly<Record<string, string>> = {},
): { field: string; reason: string }[] {
  if (!isApiError(error)) return [];
  if (error.is(ErrorCodes.VALIDATION_FAILED))
    return error.fieldErrors.map(({ field, reason }) => ({ field, reason }));
  if (!Object.hasOwn(codeFields, error.code)) return [];
  const field = codeFields[error.code];
  return field === undefined ? [] : [{ field, reason: error.code }];
}

// src/shared/i18n/error-text.ts — addition: the text of a stored code (pending items keep the code, not the error)
export function errorKeyOfCode(code: string | null): ErrorTextKey {
  const key = `errors.${code ?? 'NETWORK_ERROR'}`;
  return isErrorCodeKey(key) ? key : 'errorFallback.client';
}
