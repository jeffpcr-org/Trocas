// @ts-check
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/**
 * Lint rules for the Trocas monorepo.
 *
 * Beyond the usual correctness rules, a few rules here encode project doctrine and are
 * deliberately errors rather than warnings: reading configuration in one place, never building
 * SQL by concatenation, and never using a non-cryptographic generator where randomness matters.
 * Each one exists because the alternative is a class of bug you cannot find by reading a diff.
 */
export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '**/*.tsbuildinfo',
      'apps/api/src/generated/**',
      'apps/api/prisma/migrations/**',
      'apps/app/.expo/**',
      'data/**',
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,

  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['*.mjs', '*.js', '*.config.ts'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-console': 'error',
      'no-param-reassign': 'error',
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message:
            'Math.random is not a cryptographic generator. Use node:crypto (randomUUID, randomInt, randomBytes).',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.name='process'][property.name='env']",
          message:
            'Read configuration through the validated env module (apps/api/src/bootstrap/env.ts), never process.env directly.',
        },
        {
          selector: 'CallExpression[callee.property.name=/^\\$(queryRawUnsafe|executeRawUnsafe)$/]',
          message:
            'Unsafe raw SQL. Use the $queryRaw/$executeRaw tagged templates so every value is parameterised.',
        },
        {
          selector: "CallExpression[callee.name='eval']",
          message: 'eval builds code from data. Not allowed.',
        },
        {
          selector: "NewExpression[callee.name='Function']",
          message: 'The Function constructor builds code from data. Not allowed.',
        },
      ],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
  },

  // The env module is the single place allowed to touch process.env — that is its whole job.
  {
    files: ['apps/api/src/bootstrap/env.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },

  // The Expo app: React hook rules, and its own configuration module.
  {
    files: ['apps/app/**/*.{ts,tsx}'],
    ...reactHooks.configs.flat['recommended-latest'],
  },
  {
    files: ['apps/app/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.name='process'][property.name='env']",
          message:
            'Read configuration through apps/app/src/config/env.ts, never process.env directly. Everything there is public: it is inlined into the bundle.',
        },
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message:
            'Render text as React children, which escapes it. HTML from the API or a user is never injected (RFC §13).',
        },
        {
          selector: "CallExpression[callee.name='eval']",
          message: 'eval builds code from data. Not allowed.',
        },
        {
          selector: "NewExpression[callee.name='Function']",
          message: 'The Function constructor builds code from data. Not allowed.',
        },
      ],
    },
  },
  {
    files: ['apps/app/src/config/env.ts', 'apps/app/jest.setup.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },

  // Tests set up their own environment, and seed scripts are CLIs that report on stdout.
  {
    files: [
      'apps/api/tests/**/*.ts',
      'apps/api/prisma/seed.ts',
      'apps/api/prisma/seed-demo.ts',
      'apps/api/scripts/**/*.ts',
    ],
    rules: {
      'no-restricted-syntax': 'off',
      'no-console': 'off',
    },
  },

  // Config files live outside the compiled projects.
  {
    files: ['**/*.config.{ts,mjs,js}', '**/*.mjs'],
    extends: [tseslint.configs.disableTypeChecked],
    rules: {
      'no-restricted-syntax': 'off',
      'no-console': 'off',
    },
  },

  // Expo config plugins run in Node while `expo prebuild` generates the native project. They are
  // CommonJS because Expo loads them with `require`, and they are not part of the app's tsconfig.
  {
    files: ['apps/app/plugins/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { sourceType: 'commonjs' },
    rules: {
      'no-restricted-syntax': 'off',
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
);
