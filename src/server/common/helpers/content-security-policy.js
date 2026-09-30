import crypto from 'node:crypto'

/**
 * Generates a fresh, cryptographically random nonce per request and sends a
 * Content-Security-Policy header built from it. The templates
 * reference a `cspNonce` view variable on every inline <style>/<script> tag
 * (see layouts/page.njk, summary.html, constraints/index.html)
 * `request.app.cspNonce` is read by config/nunjucks/context/context.js
 * and exposed to every view as `cspNonce`.
 *
 * worker-src allows blob: for MapLibre GL (bundled via the forms engine's
 * `shared.js`), which loads its GL workers from a blob URL rather than a
 * same-origin script file.
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const contentSecurityPolicy = {
  plugin: {
    name: 'content-security-policy',
    register(server) {
      server.ext('onRequest', (request, h) => {
        request.app.cspNonce = crypto.randomBytes(16).toString('base64')
        return h.continue
      })

      server.ext('onPreResponse', (request, h) => {
        const { response } = request
        const nonce = request.app.cspNonce
        const header = [
          "default-src 'self'",
          `script-src 'self' 'nonce-${nonce}'`,
          `style-src 'self' 'nonce-${nonce}'`,
          "img-src 'self' data:",
          "font-src 'self'",
          "connect-src 'self'",
          "worker-src 'self' blob:",
          "object-src 'none'",
          "base-uri 'self'",
          "frame-ancestors 'none'"
        ].join('; ')

        if (response.isBoom) {
          response.output.headers['content-security-policy'] = header
        } else {
          response.header('content-security-policy', header)
        }

        return h.continue
      })
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
