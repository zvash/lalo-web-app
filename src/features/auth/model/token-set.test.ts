import { it, expect } from 'vitest';
import { parseTokenSet, serializeTokenSet, type TokenSet } from './token-set';
const tokens: TokenSet = {
  v: 1,
  accessToken: 'a',
  refreshToken: 'r',
  idToken: 'i',
  expiresAt: 300000,
  scope: 'openid',
  sessionState: null,
  claims: { iss: 'issuer', sub: 'id', aud: ['web'], exp: 300, iat: 0 },
};
it('ID-03: round trips only the approved token fields', () => {
  const claims = { ...tokens.claims, email: 'excluded' };
  const raw = serializeTokenSet({ ...tokens, claims });
  expect(raw).not.toContain('excluded');
  expect(parseTokenSet(raw)).toEqual(tokens);
});
it('ID-03: treats broken or incomplete tokens as signed out', () => {
  for (const raw of [
    null,
    '{',
    JSON.stringify({ ...tokens, v: 2 }),
    JSON.stringify({ ...tokens, refreshToken: undefined }),
  ])
    expect(parseTokenSet(raw)).toBeNull();
});
