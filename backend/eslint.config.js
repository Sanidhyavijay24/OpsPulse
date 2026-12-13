import globals from 'globals';
import js from '@eslint/js';
import n from 'eslint-plugin-n';

export default [
  {
    files: ['src/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.es2021,
      },
      ecmaVersion: 2021,
      sourceType: 'module',
    },
    plugins: {
      n,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...n.configs['flat/recommended'].rules,
      'no-console': 'off',
      'no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
        },
      ],
      'prefer-const': 'error',
      'no-var': 'error',
      'eqeqeq': ['error', 'always'],
      'no-empty-function': 'off',
      'object-shorthand': 'off',
      'consistent-return': 'off',
      'no-return-early': 'off',
      'no-constant-condition': 'off',
      // 'autocannon' and 'mongodb-memory-server' are devDependencies used
      // by the benchmark runner in benchmarks/; not publishable runtime deps.
      'n/no-unpublished-import': 'off',
      // These are CLI entrypoints and a benchmark runner that intentionally
      // exit on failure; not a lint violation for this project's scope.
      'n/no-process-exit': 'off',
    },
  },
];