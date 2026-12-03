const { createConfig } = require('@openedx/frontend-base/tools');

module.exports = createConfig('test', {
  testEnvironment: '<rootDir>/jsdom-environment-with-node-fetch.mjs',
  setupFilesAfterEnv: [
    '<rootDir>/src/setupTest.tsx',
  ],
  coveragePathIgnorePatterns: [
    'src/setupTest.tsx',
    'src/i18n',
    'src/__mocks__',
    'src/tests',
    'src/components/tinymceContentCss.js',
  ],
  moduleNameMapper: {
    '^@src/(.*)$': '<rootDir>/src/$1',
    '\\.svg$': '<rootDir>/src/__mocks__/svg.js',
    '\\.(jpg|jpeg|png|gif|eot|otf|webp|ttf|woff|woff2|mp4|webm|wav|mp3|m4a|aac|oga)$': '<rootDir>/src/__mocks__/file.js',
  },
});
