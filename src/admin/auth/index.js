import { config } from '~/src/config/config.js'
import {
  loginGetController,
  loginPostController,
  logoutPostController
} from './controller.js'

const BYPASS_PATHS = new Set(['/health', '/login', '/favicon.ico'])
const BYPASS_PREFIXES = [
  '/stylesheets/',
  '/javascripts/',
  '/assets/',
  `${config.get('assetPath')}/`
]

/**
 * Every admin route requires a signed-in session except the ones above.
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const adminAuth = {
  plugin: {
    name: 'adminAuth',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/login',
          ...loginGetController
        },
        {
          method: 'POST',
          path: '/login',
          ...loginPostController
        },
        {
          method: 'POST',
          path: '/logout',
          ...logoutPostController
        }
      ])

      server.ext('onPreHandler', (request, h) => {
        const { path } = request
        if (
          BYPASS_PATHS.has(path) ||
          BYPASS_PREFIXES.some((prefix) => path.startsWith(prefix))
        ) {
          return h.continue
        }
        if (request.yar.get('adminAuthenticated')) {
          return h.continue
        }
        const next = encodeURIComponent(
          request.url.pathname + request.url.search
        )
        return h.redirect(`/login?next=${next}`).takeover()
      })
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
