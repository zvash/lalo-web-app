import { expect, it } from 'vitest';
import type { paths } from './generated/lalo-api';
import type { SearchPaths } from './search-paths';

/**
 * A compile-time alarm. While the committed contract has no search paths, this type is `true`. After a contract sync
 * that brings them, `npm run typecheck` fails on the next line: follow Step 5.2 of docs/plans/f8_prs.md.
 */
type StillProvisional = [Extract<keyof SearchPaths, keyof paths>] extends [never] ? true : false;
const stillProvisional: StillProvisional = true;

it('F8: the search contract is provisional until the synced contract has the paths', () => {
  expect(stillProvisional).toBe(true);
});
