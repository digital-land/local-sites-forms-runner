/**
 * @type {Config}
 */
export default {
  rootDir: '.',
  verbose: true,
  resetModules: true,
  clearMocks: true,
  silent: false,
  testMatch: ['**/src/**/*.test.js'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.public/'],
  reporters: ['default', ['github-actions', { silent: false }], 'summary'],
  setupFiles: ['<rootDir>/.jest/setup-file.js'],
  setupFilesAfterEnv: ['<rootDir>/.jest/setup-file-after-env.js'],
  coverageProvider: 'v8',
  collectCoverageFrom: ['src/**/*.js'],
  coveragePathIgnorePatterns: [
    '<rootDir>/node_modules/',
    '<rootDir>/.server',
    '<rootDir>/.public',
    '<rootDir>/src/server/common/test-helpers',
    '<rootDir>/src/client/javascripts/application.js',
    '<rootDir>/src/index.js',
    'index.js'
  ],
  coverageDirectory: '<rootDir>/coverage',
  transform: {
    '^.+\\.m?[jt]s$': 'babel-jest'
  },
  transformIgnorePatterns: [
    `node_modules/(?!${[
      '@defra/hapi-tracing', // Supports ESM only
      '@defra/forms-engine-plugin',
      '@defra/forms-model',
      '@exodus/bytes', // ESM only, required by encoding-sniffer
      '@joi/date', // ESM only (.mjs), required by @defra/forms-model 4.x
      'geodesy', // ESM only, required by @defra/forms-engine-plugin 5.x
      'encoding-sniffer', // ESM only from 1.x, required by cheerio
      'nanoid',
      'slug',
      'uuid'
    ].join('|')}/)`
  ]
}

/**
 * @import { Config } from 'jest'
 */
