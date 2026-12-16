/**
 * Date and time display (TRD section 7.11). The API sends UTC (RFC 3339). The UI shows
 * local time in the user's profile time zone (PRD USR-01) and UI language. Formatters
 * are expensive to create, so create them once per (locale, time zone) and reuse them.
 */
export function createTimeFormatter(locale: string, timeZone?: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  });
  return (iso) => format.format(new Date(iso));
}

export function createDayFormatter(locale: string, timeZone?: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(timeZone ? { timeZone } : {}),
  });
  return (iso) => format.format(new Date(iso));
}
