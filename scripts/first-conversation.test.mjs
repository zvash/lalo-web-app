// @vitest-environment node
import { expect, it } from 'vitest';
import { firstConversationFiles } from './lib/first-conversation.mjs';

const manifest = {
  'index.html': { file: 'entry.js', imports: ['shared'], dynamicImports: ['settings'] },
  page: { file: 'page.js', imports: ['editor'] },
  editor: { file: 'editor.js', imports: ['shared'] },
  shared: { file: 'shared.js' },
  '_realtime-hash.js': { name: 'realtime', file: 'socket.js' },
  settings: { file: 'settings.js' },
};

it('DL-47: counts static imports once and finds a shared chunk by name', () => {
  expect(firstConversationFiles(manifest, ['page', 'realtime'])).toEqual(
    new Set(['entry.js', 'shared.js', 'page.js', 'editor.js', 'socket.js']),
  );
});

it('DL-47: fails when a configured chunk disappears', () => {
  expect(() => firstConversationFiles(manifest, ['missing'])).toThrow(
    'Not in the manifest: missing',
  );
});
