// @vitest-environment node
import { ESLint, Linter } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint(); // reads eslint.config.js from the repository root

/** The configured rule for a path, run on one snippet with the default parser. */
async function ruleIds(filePath, code) {
  const config = await eslint.calculateConfigForFile(filePath);
  const rules = {
    'no-restricted-imports': config.rules['no-restricted-imports'],
    'no-restricted-globals': config.rules['no-restricted-globals'],
  };
  return new Linter().verify(code, [{ rules }]).map((message) => message.ruleId);
}

describe('model files are pure TypeScript (TRD 6.2)', () => {
  it('TRD 6.2: a model file cannot import React', async () => {
    for (const source of [
      'react',
      'react-dom/client',
      'react-router',
      'react-i18next',
      '@tanstack/react-query',
    ]) {
      expect(
        await ruleIds('src/features/organizations/model/slug.ts', `import x from '${source}';`),
      ).toEqual(['no-restricted-imports']);
    }
  });
  it('TRD 6.2: a model test cannot import React either', async () => {
    expect(
      await ruleIds('src/features/organizations/model/slug.test.ts', "import x from 'react';"),
    ).toEqual(['no-restricted-imports']);
  });
  it('TRD 6.2: a model file cannot use window or document', async () => {
    expect(
      await ruleIds(
        'src/features/profile/model/time-zones.ts',
        'export const w = window.innerWidth + document.title + navigator.language + location.href;',
      ),
    ).toEqual([
      'no-restricted-globals',
      'no-restricted-globals',
      'no-restricted-globals',
      'no-restricted-globals',
    ]);
  });
  it('TRD 6.2: a model file may import shared code', async () => {
    expect(
      await ruleIds(
        'src/features/organizations/model/slug.ts',
        "import { isUuid } from '@/shared/lib/ids';",
      ),
    ).toEqual([]);
  });
  it('TRD 6.2: a ui file may still import React', async () => {
    expect(
      await ruleIds(
        'src/features/organizations/ui/OrgSwitcher.tsx',
        "import { useState } from 'react';",
      ),
    ).toEqual([]);
  });
});
