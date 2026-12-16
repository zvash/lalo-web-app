import { describe, expect, it } from 'vitest';
import en from './locales/en.json';
import fa from './locales/fa.json';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('locale files', () => {
  it('have the same keys in every language', () => {
    expect(keys(fa).sort()).toEqual(keys(en).sort());
  });

  it('keep every interpolation variable', () => {
    const variables = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
    const flat = (obj: unknown, path: string): unknown =>
      path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], obj);
    for (const key of keys(en)) {
      expect(variables(String(flat(fa, key))), key).toEqual(variables(String(flat(en, key))));
    }
  });
});
