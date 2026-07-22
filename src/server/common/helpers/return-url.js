/**
 * Resolve an optional return destination (e.g. the check-your-answers page's
 * Change links pass returnUrl=/call-for-sites/summary).
 *
 * The untrusted input is used only as a lookup key into a fixed allowlist of
 * in-app destinations; the value returned is always a constant from this table,
 * never the caller's string. A query param therefore can never steer a redirect
 * off-site (CWE-601 open redirect). Add an entry here to permit a new return
 * target — deny by default.
 * @param {unknown} raw
 * @returns {string | undefined}
 */
const RETURN_DESTINATIONS = new Map([
  ['/call-for-sites/summary', '/call-for-sites/summary']
])

export function safeReturnUrl(raw) {
  return typeof raw === 'string' && RETURN_DESTINATIONS.has(raw)
    ? RETURN_DESTINATIONS.get(raw)
    : undefined
}
