const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier/flat');
const a11y = require('eslint-plugin-react-native-a11y');

// Accessibility is a hard requirement (see CLAUDE.md), so these rules are errors.
const a11yRules = [
  'has-valid-accessibility-role',
  'has-valid-accessibility-state',
  'has-valid-accessibility-value',
  'has-valid-accessibility-actions',
  'has-valid-accessibility-descriptors',
  'has-valid-accessibility-component-type',
  'has-valid-accessibility-ignores-invert-colors',
  'has-valid-accessibility-live-region',
  'has-valid-important-for-accessibility',
  'no-nested-touchables',
];

module.exports = defineConfig([
  globalIgnores(['node_modules/', 'dist/', '.expo/', 'coverage/']),
  expo,
  prettier,
  {
    files: ['scripts/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { __dirname: 'readonly', require: 'readonly', console: 'readonly', process: 'readonly' },
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-native-a11y': a11y },
    rules: Object.fromEntries(a11yRules.map((r) => [`react-native-a11y/${r}`, 'error'])),
  },
]);
