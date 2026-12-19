/**
 * Time zone choices (USR-01): UTC plus the IANA regions this browser knows (`Intl.supportedValuesOf`,
 * which does not list "UTC"). A browser and the JDK can name a zone differently (Asia/Calcutta and
 * Asia/Kolkata), so the profile's current value is always kept in the list.
 */
export function timeZoneOptions(
  current: string,
  supported: () => readonly string[] = () => Intl.supportedValuesOf('timeZone'),
): string[] {
  const zones = new Set<string>(supported());
  zones.delete('UTC');
  if (current !== '' && current !== 'UTC') zones.add(current);
  return ['UTC', ...[...zones].sort((a, b) => a.localeCompare(b, 'en'))];
}

/** This device's time zone, for the "Use this device's time zone" button. */
export function deviceTimeZone(
  resolve: () => string = () => Intl.DateTimeFormat().resolvedOptions().timeZone,
): string | null {
  const zone = resolve();
  return zone === '' ? null : zone;
}
