import { describe, expect, it } from 'vitest';
import { spdxAllowed } from './spdx.mjs';

const allowed = new Set(['MIT', 'Apache-2.0', 'MPL-2.0']);

describe('spdxAllowed (license check, TRD 10.9)', () => {
  it('accepts a single allowed license', () => {
    expect(spdxAllowed('MIT', allowed)).toBe(true);
  });

  it('needs only one side of OR', () => {
    expect(spdxAllowed('(MPL-2.0 OR Apache-2.0)', allowed)).toBe(true);
    expect(spdxAllowed('GPL-3.0-only OR MIT', allowed)).toBe(true);
  });

  it('needs both sides of AND', () => {
    expect(spdxAllowed('MIT AND GPL-3.0-only', allowed)).toBe(false);
    expect(spdxAllowed('(MIT AND Apache-2.0)', allowed)).toBe(true);
  });

  it('rejects strong copyleft and source-available licenses', () => {
    expect(spdxAllowed('AGPL-3.0-only', allowed)).toBe(false);
    expect(spdxAllowed('BUSL-1.1', allowed)).toBe(false);
  });
});
