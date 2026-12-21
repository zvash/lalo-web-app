import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import { eventSchemas, parseFrame } from './events';
import { invalidFrames, knownDifferences, validFrames } from './frames.test-data';

/**
 * Contract test (TRD 7.8.6, 9.5): the same sample frames go through Ajv with the backend's JSON Schemas and through
 * the app's zod/mini parsers. A contract sync that adds or changes a schema makes this test fail until the parsers and
 * the samples follow.
 */
const files = import.meta.glob<Record<string, unknown>>('/contracts/realtime/schemas/*.json', {
  eager: true,
  import: 'default',
});
const schemas = new Map(
  Object.entries(files).map(([path, schema]) => [path.replace(/^.*\/(.+)\.json$/, '$1'), schema]),
);
// Strict mode, except two checks that the contract trips on purpose: `not: { required: [...] }` names fields
// that are absent by design (strictRequired), and `if`/`then` blocks have no `type` (strictTypes).
const ajv = new Ajv2020({
  allErrors: true,
  strict: true,
  strictRequired: false,
  strictTypes: false,
});
addFormats(ajv);
const validators = new Map([...schemas].map(([type, schema]) => [type, ajv.compile(schema)]));

function ajvAccepts(frame: Record<string, unknown>): boolean {
  const validate = validators.get(String(frame.type));
  if (validate === undefined) throw new Error(`No JSON Schema for ${String(frame.type)}`);
  return validate(frame);
}
const zodAccepts = (frame: Record<string, unknown>) =>
  parseFrame(JSON.stringify(frame)).kind === 'event';

describe('real-time contract (contracts/realtime/schemas)', () => {
  it('every schema file has a zod/mini parser and a valid sample, and nothing more', () => {
    expect([...schemas.keys()].sort()).toEqual(Object.keys(eventSchemas).sort());
    const sampled = new Set(validFrames.map(([, frame]) => frame.type));
    expect([...schemas.keys()].filter((type) => !sampled.has(type))).toEqual([]);
  });

  it.each(validFrames)('valid for both: %s', (_, frame) => {
    expect(ajvAccepts(frame)).toBe(true);
    expect(zodAccepts(frame)).toBe(true);
  });

  it.each(invalidFrames)('invalid for both: %s', (_, frame) => {
    expect(ajvAccepts(frame)).toBe(false);
    expect(zodAccepts(frame)).toBe(false);
  });

  it.each(knownDifferences)('known difference: $name', ({ frame, ajv: a, zod: z }) => {
    expect(ajvAccepts(frame)).toBe(a);
    expect(zodAccepts(frame)).toBe(z);
  });
});
