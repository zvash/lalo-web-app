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

/** "1 December 2026" for join dates and expiry in lists. */
export function createDateFormatter(timeZone?: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(timeZone ? { timeZone } : {}),
  });
  return (iso) => format.format(new Date(iso));
}
/** "27 December 2026 at 10:00" for the invitation expiry on /invite. */
export function createDateTimeFormatter(timeZone?: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  });
  return (iso) => format.format(new Date(iso));
}

// src/shared/lib/datetime.ts — addition
/** 'YYYY-MM-DD' of an instant in a time zone: the key of the day dividers (TRD 7.11). Create once per time zone. */
export function createDayKey(timeZone?: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  });
  return (iso) => {
    const parts = format.formatToParts(new Date(iso));
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === type)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  };
}
