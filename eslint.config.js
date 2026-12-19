// ESLint flat config. The rules in the "Lalo guardrails" blocks encode TRD section 6 (module
// boundaries) and section 10 (security). Do not turn a guardrail off to make a change pass.
// If a rule blocks correct code, ask in the pull request and record the decision.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Import rules for every file in src/. */
const baseImportPatterns = [
  {
    group: ['@/features/*/*', '@/features/*/**'],
    message:
      'Import a feature only through its public index, for example "@/features/timeline". (TRD 6.2)',
  },
  {
    group: ['../../*', '../../**'],
    message: 'Use the "@/..." alias for imports that leave the current folder group. (TRD 6.2)',
  },
  {
    group: ['react-router-dom'],
    message: 'Import from "react-router" (React Router 8).',
  },
];

/** Shared code must not know about features or the app shell. */
const sharedImportPatterns = [
  ...baseImportPatterns,
  {
    group: ['@/features', '@/features/*', '@/app', '@/app/*', '@/mocks', '@/mocks/*'],
    message: 'src/shared must not import features, app or mocks. (TRD 6.2)',
  },
];

const securitySyntax = [
  {
    selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
    message: 'Render HTML only through <SafeHtml> from "@/shared/content". (TRD 8.5, 10.6)',
  },
  {
    selector: 'MemberExpression[property.name=/^(innerHTML|outerHTML)$/]',
    message: 'Do not write HTML strings to the DOM. Use <SafeHtml>. (TRD 10.6)',
  },
  {
    selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
    message: 'Do not write HTML strings to the DOM. Use <SafeHtml>. (TRD 10.6)',
  },
  {
    selector: "NewExpression[callee.name='WebSocket']",
    message: 'Only the realtime transport opens WebSockets. (TRD 7.8)',
  },
  {
    selector: "CallExpression[callee.name='eval'], NewExpression[callee.name='Function']",
    message: 'No eval: the CSP forbids it. (TRD 10.4)',
  },
];

const restrictedGlobals = [
  { name: 'localStorage', message: 'Use "@/shared/lib/storage". (TRD 10.7)' },
  { name: 'sessionStorage', message: 'Use "@/shared/lib/storage". (TRD 10.7)' },
  { name: 'fetch', message: 'Use the API client from "@/shared/api". (TRD 7.3)' },
];

const restrictedProperties = [
  { object: 'window', property: 'localStorage', message: 'Use "@/shared/lib/storage".' },
  { object: 'window', property: 'sessionStorage', message: 'Use "@/shared/lib/storage".' },
  { object: 'window', property: 'fetch', message: 'Use the API client from "@/shared/api".' },
  { object: 'globalThis', property: 'fetch', message: 'Use the API client from "@/shared/api".' },
];

/** model/ is pure TypeScript (TRD 6.2): no React family, no DOM. Hooks go to ui/ or api/. */
const modelImportPatterns = [
  ...baseImportPatterns,
  {
    group: [
      'react',
      'react/*',
      'react-dom',
      'react-dom/*',
      'react-router',
      'react-router/*',
      'react-i18next',
      'react-i18next/*',
      '@tanstack/react-*/*',
      '@tanstack/react-*',
    ],
    message:
      'model/ files are pure TypeScript: no React. Put hooks and components in ui/ or api/. (TRD 6.2)',
  },
];
const domGlobals = ['window', 'document', 'navigator', 'location'].map((name) => ({
  name,
  message:
    'model/ files do not touch the browser. Pass what you need as an argument (a port). (TRD 6.2)',
}));

export default defineConfig([
  globalIgnores([
    'dist',
    'coverage',
    'playwright-report',
    'test-results',
    'docs',
    'contracts',
    'src/shared/api/generated',
  ]),

  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      eqeqeq: ['error', 'always'],
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },

  // React application code.
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [
      reactHooks.configs.flat['recommended-latest'],
      jsxA11y.flatConfigs.strict,
      reactRefresh.configs.vite,
    ],
    languageOptions: { globals: globals.browser },
    rules: {
      // Lalo guardrails.
      'no-restricted-imports': ['error', { patterns: baseImportPatterns }],
      'no-restricted-syntax': ['error', ...securitySyntax],
      'no-restricted-globals': ['error', ...restrictedGlobals],
      'no-restricted-properties': ['error', ...restrictedProperties],
    },
  },
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: sharedImportPatterns }],
    },
  },

  // The few places that may touch a restricted API. Keep this list short and reviewed.
  {
    files: ['src/shared/content/SafeHtml.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...securitySyntax.filter((s) => !s.selector.includes('dangerouslySetInnerHTML')),
      ],
    },
  },
  {
    files: ['src/shared/lib/storage.ts'],
    rules: { 'no-restricted-globals': 'off', 'no-restricted-properties': 'off' },
  },
  {
    files: ['src/shared/api/**/*.ts', 'src/shared/config/load-runtime-config.ts'],
    rules: {
      'no-restricted-globals': ['error', ...restrictedGlobals.filter((g) => g.name !== 'fetch')],
      'no-restricted-properties': 'off',
    },
  },
  {
    files: ['src/features/realtime/transport/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...securitySyntax.filter((s) => !s.selector.includes('WebSocket')),
      ],
    },
  },

  // Unit and component tests.
  {
    files: ['src/**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}'],
    rules: {
      // Tests may climb folders (for example to read public/config.json), but still use
      // features only through their public index.
      'no-restricted-imports': [
        'error',
        { patterns: baseImportPatterns.filter((p) => !p.group.includes('../../*')) },
      ],
      '@typescript-eslint/no-non-null-assertion': 'off',
      'no-restricted-globals': 'off',
      'no-restricted-properties': 'off',
      'no-restricted-syntax': 'off',
    },
  },

  {
    files: ['src/features/*/model/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: modelImportPatterns }],
      'no-restricted-globals': ['error', ...restrictedGlobals, ...domGlobals],
    },
  },
  // Node files: configs, scripts and end-to-end tests.
  {
    files: ['*.config.{ts,js}', 'config/**/*.ts', 'e2e-integration/**/*.ts', 'e2e/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['e2e/**/*.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    files: ['**/*.{js,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node, sourceType: 'module' },
    rules: { 'no-console': 'off' },
  },
]);
