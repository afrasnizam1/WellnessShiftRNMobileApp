module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    // Existing code has many of these; keep them visible as warnings so lint can gate real errors.
    '@typescript-eslint/no-unused-vars': 'warn',
    'react-hooks/exhaustive-deps': 'warn',
    'react-native/no-inline-styles': 'off',
  },
  overrides: [{ files: ['**/*.test.ts', '**/*.test.tsx'], env: { jest: true } }],
};
