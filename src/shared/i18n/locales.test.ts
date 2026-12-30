import { initI18n } from './i18n';
import { expect, it } from 'vitest';
import en from './locales/en.json';

function flatEntries(value: unknown, prefix = ''): [string, string][] {
  if (typeof value === 'string') return [[prefix, value]];
  if (typeof value !== 'object' || value === null) throw new Error(prefix);
  return Object.entries(value).flatMap(([key, child]) =>
    flatEntries(child, prefix ? `${prefix}.${key}` : key),
  );
}

it('TRD 8.10: every English string is non-empty and uses simple {{variable}} names', () => {
  for (const [key, text] of flatEntries(en)) {
    expect(text.trim(), key).not.toBe('');
    for (const name of [...text.matchAll(/\{\{([^}]*)\}\}/g)].map((m) => m[1])) {
      expect(name, key).toMatch(/^\w+$/);
    }
  }
});

it('FE-ADR-018: every English text renders with the configured product name', () => {
  const i18n = initI18n('Zebra');
  const named = [];
  for (const [key, text] of flatEntries(en)) {
    const rendered = i18n.t(key, { defaultValue: '' });
    expect(rendered, key).toBe(text.replaceAll('{{productName}}', 'Zebra'));
    if (rendered.includes('Zebra')) named.push(key);
  }
  expect(named.sort()).toEqual([
    'app.name',
    'auth.callback.failedBody',
    'errors.NETWORK_ERROR',
    'home.title',
    'realtime.tooManySessions',
    'realtime.unavailable',
    'search.paused',
  ]);
});
