/**
 * Calendar days ("2026-11-01", the value of <input type="date">) and the instant a day starts in a time zone
 * (TRD 7.11, K7). JavaScript has no built-in conversion from a local time to an instant that every supported browser
 * knows (Temporal is missing in Safari), so this uses Intl, which knows every IANA time zone.
 */
export function isCalendarDate(value: string): boolean {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value); // refuses 2026-02-30
}

/** How far the clocks of `timeZone` are ahead of UTC at `instant`, in milliseconds. */
function offsetAt(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-u-hc-h23', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  const local = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
    part('second'),
  );
  return local - instant;
}

/**
 * The instant at which `date` starts in `timeZone`, as RFC 3339 UTC. Two offsets are possible around a clock change;
 * the right one gives a local time that is midnight. Some zones skip midnight on that day (Beirut, Santiago): then the
 * day starts at the later of the two.
 */
export function startOfDay(date: string, timeZone: string): string {
  const midnight = Date.parse(`${date}T00:00:00Z`);
  const day = 24 * 60 * 60 * 1_000;
  const candidates = [midnight - day, midnight + day].map((t) => midnight - offsetAt(t, timeZone));
  const exact = candidates.filter((t) => t + offsetAt(t, timeZone) === midnight);
  const start = exact.length > 0 ? Math.min(...exact) : Math.max(...candidates);
  return new Date(start).toISOString().replace('.000Z', 'Z');
}
