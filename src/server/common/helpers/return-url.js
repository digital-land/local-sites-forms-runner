/**
 * Validate an optional return destination (e.g. the check-your-answers page's
 * Change links pass returnUrl=/call-for-sites/summary). Relative paths only,
 * so a query param can never redirect off-site.
 * @param {unknown} raw
 * @returns {string | undefined}
 */
export function safeReturnUrl(raw) {
  return typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')
    ? raw
    : undefined
}
