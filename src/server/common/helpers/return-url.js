/**
 * Validate an optional return destination (e.g. the check-your-answers page's
 * Change links pass returnUrl=/call-for-sites/summary).
 *
 * Allowlist by prefix: the value must be a path inside this app's own journey.
 * Anything else — absolute URLs, protocol-relative `//host`, backslash tricks
 * (`/\host`), CRLF injection, or paths outside `/call-for-sites/` — is rejected
 * so a query param can never steer a redirect off-site (CWE-601 open redirect).
 * @param {unknown} raw
 * @returns {string | undefined}
 */
const ALLOWED_PREFIX = '/call-for-sites/'

export function safeReturnUrl(raw) {
  if (typeof raw !== 'string') {
    return undefined
  }
  if (!raw.startsWith(ALLOWED_PREFIX)) {
    return undefined
  }
  // Reject protocol-relative (`//`), backslash host tricks and CRLF injection.
  if (raw.includes('//') || raw.includes('\\') || /[\r\n]/.test(raw)) {
    return undefined
  }
  return raw
}
