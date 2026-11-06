import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * The platform is shared by every app and depends on none: no app imports (`@repo/*`, the
 * apps' `@/` alias, or paths into apps/). Apps import it only through src/index.ts.
 */
export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@repo/*', '@/*', '**/apps/**'],
              message: 'The platform must not depend on any app.',
            },
          ],
        },
      ],
    },
  },
  // Only src/ui is React: the main entry must stay importable from pure code (web workers).
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/ui/**', 'src/**/*.test.{ts,tsx}', 'src/test-setup.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@repo/*', '@/*', '**/apps/**'],
              message: 'The platform must not depend on any app.',
            },
            {
              group: [
                'react',
                'react/*',
                'react-dom',
                'react-dom/*',
                'lucide-react',
                '**/ui',
                '**/ui/*',
              ],
              message: 'Only src/ui (the `@repo/platform/ui` entry) may use React.',
            },
          ],
        },
      ],
    },
  },
  { files: ['*.config.{js,ts}'], languageOptions: { globals: { ...globals.node } } },
  prettier,
);
