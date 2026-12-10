// Lint for the whole monorepo: TypeScript rules, no type-aware rules (fast); each package runs it on its own folder
// (sources, tests, scripts, configuration), then tools/check-size.mjs (300 lines at most per file) and
// tools/check-comments.mjs (no history, no task id in a comment); the root `tools/` have the same checks
// (`pnpm lint:tools`, run first by `pnpm check` and `pnpm lint`).
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/.turbo/**', '**/.cache/**', 'openspec/**', '**/drizzle/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "TSAsExpression[expression.type='TSAsExpression'][expression.typeAnnotation.type='TSUnknownKeyword']",
          message:
            '`as unknown as` silences the type checker: type the value properly (a type guard, a zod parse, a generic).',
        },
      ],
    },
  },
  {
    // a room or an account in a web test is built whole (src/testing/room.ts: roomState(), account(), member()), never
    // cast from a half-made object: the component under test would read holes (the `TypeError`s a test then hides)
    files: ['apps/web/**/*.test.{ts,tsx}', 'apps/web/src/**/test-kit.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "TSAsExpression[expression.type='TSAsExpression'][expression.typeAnnotation.type='TSUnknownKeyword']",
          message:
            '`as unknown as` silences the type checker: type the value properly (a type guard, a zod parse, a generic).',
        },
        {
          selector:
            "TSAsExpression > TSTypeReference[typeName.name='RoomState'], TSAsExpression > TSTypeReference[typeName.name='Partial'] > TSTypeParameterInstantiation > TSTypeReference[typeName.name='RoomState']",
          message:
            'a room is built whole: roomState({ … }) (src/testing/room.ts), not a half-made object cast to RoomState.',
        },
      ],
    },
  },
  {
    // the extension's scripts, and the pages' code run by the end-to-end tests: the WebExtensions API (`chrome`)
    files: ['apps/extension/src/**/*.js', 'tests/e2e/**/*.mjs'],
    languageOptions: { globals: globals.webextensions },
  },
  {
    // the rules of hooks, every value an effect reads in its dependencies (a value left out on purpose: read it
    // through useEffectEvent), and the React Compiler's rules (refs, purity, immutability, set-state-in-effect…):
    // every rule of the plugin's `recommended-latest`, as errors (openspec refactor-architecture, decision 19)
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: Object.fromEntries(Object.keys(reactHooks.configs['recommended-latest'].rules).map(rule => [rule, 'error'])),
  },
);
