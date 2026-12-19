const DISPLAY_LOCALE = 'en';

/**
 * Date and time display (TRD section 7.11). The API sends UTC (RFC 3339). The UI shows
 * local time in the user's profile time zone (PRD USR-01) in English. Formatters
 * are expensive to create, so create them once per time zone and reuse them.
 */
export function createTimeFormatter(timeZone?: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    hour: '2-digit',
    minute: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  });
  return (iso) => format.format(new Date(iso));
}

export function createDayFormatter(timeZone?: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(timeZone ? { timeZone } : {}),
  });
  return (iso) => format.format(new Date(iso));
}
