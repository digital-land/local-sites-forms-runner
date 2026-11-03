import { safeReturnUrl } from '~/src/server/common/helpers/return-url.js'

describe('#safeReturnUrl', () => {
  test('accepts an in-app path under /call-for-sites/', () => {
    expect(safeReturnUrl('/call-for-sites/summary')).toBe(
      '/call-for-sites/summary'
    )
  })

  test.each([
    ['an absolute http URL', 'https://external.com'],
    ['a protocol-relative URL', '//external.com'],
    [
      'a protocol-relative URL under the prefix',
      '/call-for-sites//external.com'
    ],
    ['a backslash host trick', '/call-for-sites/\\external.com'],
    ['a path outside the app', '/other-app/summary'],
    ['an in-app path not on the allowlist', '/call-for-sites/some-other-page'],
    ['the app prefix without trailing slash', '/call-for-sites'],
    ['a root-relative path outside the journey', '/'],
    ['a CRLF header injection', '/call-for-sites/summary\r\nLocation: x'],
    ['a bare newline', '/call-for-sites/summary\nx']
  ])('rejects %s', (_label, input) => {
    expect(safeReturnUrl(input)).toBeUndefined()
  })

  test.each([
    ['a number', 42],
    ['null', null],
    ['undefined', undefined],
    ['an array', ['/call-for-sites/summary']]
  ])('rejects non-string input: %s', (_label, input) => {
    expect(safeReturnUrl(input)).toBeUndefined()
  })
})
