// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierRecommended = require('eslint-plugin-prettier/recommended');
const boundaries = require('eslint-plugin-boundaries');

// Правило залежностей (SPEC 3.1): app → features → entities → services → shared.
// Фічі не імпортують одна одну напряму — лише через index.ts іншої фічі.
const SAME = (kind) => ({ type: kind, captured: { name: '{{ from.element.captured.name }}' } });

module.exports = defineConfig([
  expoConfig,
  prettierRecommended,
  {
    ignores: [
      'expo-env.d.ts',
      '.claude/*',
      'dist/*',
      'node_modules/*',
      '.expo/*',
      'design/*',
      'supabase/functions/*',
      'coverage/*',
      // Згенеровано drizzle-kit — не правимо вручну.
      'src/services/db/migrations/*',
    ],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { alwaysTryTypes: true } },
      'boundaries/include': ['src/**/*'],
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app' },
        { type: 'feature', pattern: 'src/features/*', capture: ['name'] },
        { type: 'entity', pattern: 'src/entities/*', capture: ['name'] },
        { type: 'service', pattern: 'src/services/*', capture: ['name'] },
        { type: 'shared', pattern: 'src/shared/*', capture: ['name'] },
      ],
    },
    rules: {
      'boundaries/no-unknown-files': 2,
      'boundaries/dependencies': [
        2,
        {
          default: 'disallow',
          policies: [
            {
              from: { element: { type: 'app' } },
              allow: {
                to: {
                  element: [
                    { type: 'app' },
                    { type: 'feature', fileInternalPath: 'index.{ts,tsx}' },
                    { type: 'entity' },
                    { type: 'service' },
                    { type: 'shared' },
                  ],
                },
              },
            },
            {
              from: { element: { type: 'feature' } },
              allow: {
                to: {
                  element: [
                    SAME('feature'),
                    { type: 'feature', fileInternalPath: 'index.{ts,tsx}' },
                    { type: 'entity' },
                    { type: 'service' },
                    { type: 'shared' },
                  ],
                },
              },
            },
            {
              from: { element: { type: 'entity' } },
              allow: { to: { element: [{ type: 'entity' }, { type: 'service' }, { type: 'shared' }] } },
            },
            {
              from: { element: { type: 'service' } },
              allow: { to: { element: [{ type: 'service' }, { type: 'shared' }] } },
            },
            {
              from: { element: { type: 'shared' } },
              allow: { to: { element: [{ type: 'shared' }] } },
            },
          ],
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      // i18next експортує ті самі методи і як default-члени, і як named — хибне спрацювання
      'import/no-named-as-default-member': 'off',
    },
  },
]);
