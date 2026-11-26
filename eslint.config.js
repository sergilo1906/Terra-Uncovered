// Configuració de lint per al codi propi del projecte Expo.
const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expo,
  { ignores: ['android/**', 'ios/**', '.expo/**', 'dist/**', 'coverage/**'] },
  { files: ['scripts/**/*.cjs'], languageOptions: { globals: { __dirname: 'readonly' } } },
  // El simulador del pont natiu s'ha d'instal·lar abans de carregar SQLite als tests.
  { files: ['tests/persistence.test.ts'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
]);
