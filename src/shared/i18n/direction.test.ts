import { describe, expect, it } from 'vitest';
import { directionOf, resolveUiLocale } from './direction';

describe('UI direction', () => {
  it('maps right-to-left languages', () => {
    expect(directionOf('fa')).toBe('rtl');
    expect(directionOf('fa-IR')).toBe('rtl');
    expect(directionOf('ar_EG')).toBe('rtl');
    expect(directionOf('en-US')).toBe('ltr');
    expect(directionOf('tr')).toBe('ltr');
  });

  it('picks the first supported language', () => {
    expect(resolveUiLocale([null, 'de-DE', 'fa-IR', 'en'])).toBe('fa');
    expect(resolveUiLocale(['EN-gb'])).toBe('en');
    expect(resolveUiLocale(['de', undefined])).toBe('en');
  });
});
