/**
 * Resolve the externally-visible base URL for a request.
 *
 * The ALB terminates TLS and forwards plain HTTP to the container, so
 * `request.server.info.protocol` is always 'http' in production — the
 * `x-forwarded-proto` header set by the ALB reflects the scheme the client
 * actually used.
 * @param {Request} request
 * @returns {string}
 */
export function getRequestBaseUrl(request) {
  const forwardedProto = request.headers['x-forwarded-proto']?.split(',')[0]
  const protocol = forwardedProto ?? request.server.info.protocol
  return `${protocol}://${request.info.host}`
}

/**
 * @import { Request } from '@hapi/hapi'
 */
