import crypto from 'node:crypto'

/** Serves the aerial map tiles (see esri-aerial.json in the forms engine) */
const ESRI_IMAGERY_ORIGIN = 'https://services.arcgisonline.com'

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
 *
 * style-src-attr is relaxed separately from style-src: nonces only cover
 * inline <style> blocks, never style="" attributes (per spec, a nonce or
 * hash never applies to attributes unless 'unsafe-hashes' is present), and
 * MapLibre/@defra/interactive-map set dozens of distinct, dynamically-valued
 * style attributes (canvas size, CSS custom properties) that can't be
 * nonce'd or hashed. Declaring style-src-attr on its own — without a nonce —
 * keeps 'unsafe-inline' live for attributes only; style-src itself stays
 * nonce-gated for <style> blocks.
 *
 * connect-src allows Esri's imagery host for the map's "Aerial"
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
          "style-src-attr 'self' 'unsafe-inline'",
          "img-src 'self' data:",
          "font-src 'self'",
          `connect-src 'self' ${ESRI_IMAGERY_ORIGIN}`,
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
