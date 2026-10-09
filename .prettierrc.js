/**
 * @type {Options}
 */
export default {
  tabWidth: 2,
  semi: false,
  singleQuote: true,
  trailingComma: 'none',
  overrides: [
    {
      files: 'e2e/**/*.spec.js',
      options: {
        printWidth: 100
      }
    }
  ]
}

/**
 * @import { Options } from 'prettier'
 */
