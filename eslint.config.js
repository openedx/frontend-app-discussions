// @ts-check

const { createLintConfig } = require('@openedx/frontend-base/tools');

module.exports = createLintConfig(
  {
    files: [
      'src/**/*',
      'site.config.*',
    ],
  },
  // The app's components get their routing from `@src/routing`, which also runs them in Learning's sidebar.
  {
    files: [
      'src/discussions/**/*',
      'src/components/**/*',
    ],
    ignores: [
      '**/*.test.*',
    ],
    rules: {
      'no-restricted-imports': ['error', {
        paths: ['react-router', 'react-router-dom'].map((name) => ({
          name,
          message: 'Import routing from `@src/routing`, which also works in the sidebar.',
        })),
      }],
    },
  },
  {
    ignores: [
      'coverage/*',
      'dist/*',
      'node_modules/*',
      'src/components/tinymceContentCss.js',
    ],
  },
);
