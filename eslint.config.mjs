import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/.expo/**', 'apps/mobile/ios/**', 'apps/mobile/android/**', 'apps/server/drizzle/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }] },
  },
  // Measurements only leave or enter the app through the protected health folders (see AGENTS.md):
  // everywhere else, no logging and no network or process access.
  {
    files: ['**/*.{ts,tsx,js,jsx,mjs,cjs,mts,cts}'],
    ignores: [
      'packages/shared/src/health/**',
      'apps/server/src/routes/**',
      'apps/mobile/src/health/**',
      'apps/server/src/app.ts',
      'apps/server/src/index.ts',
      '**/db/**',
    ],
    rules: {
      'no-console': 'error',
      'no-restricted-globals': [
        'error',
        ...['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'].map((name) => ({
          name,
          message: 'Network access belongs in the protected health folders.',
        })),
      ],
      'no-restricted-properties': [
        'error',
        { object: 'navigator', property: 'sendBeacon', message: 'Network access belongs in the protected health folders.' },
        { object: 'globalThis', property: 'fetch', message: 'Network access belongs in the protected health folders.' },
        { object: 'window', property: 'fetch', message: 'Network access belongs in the protected health folders.' },
        { object: 'process', property: 'stdout', message: 'Output belongs in the protected health folders.' },
        { object: 'process', property: 'stderr', message: 'Output belongs in the protected health folders.' },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression', message: 'Dynamic import() is only allowed in the protected health folders.' },
        { selector: "CallExpression[callee.name='require']", message: 'require() is only allowed in the protected health folders.' },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: ['axios', 'node-fetch', 'undici', 'ws', 'http', 'https', 'net', 'dns', 'child_process'].map((name) => ({
            name,
            message: 'Network and process access belong in the protected health folders.',
          })),
          patterns: [{ group: ['node:*'], message: 'Node built-ins belong in the protected health folders.' }],
        },
      ],
    },
  },
);
