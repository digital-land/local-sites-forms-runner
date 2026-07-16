import { config } from '~/src/config/config.js'
import { devAuthGetController, devAuthPostController } from './controller.js'

const BYPASS_PATHS = new Set(['/health', '/dev-auth/login'])
const BYPASS_PREFIXES = [
  '/stylesheets/',
  '/javascripts/',
  '/assets/',
  '/public/'
]

/**
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const devAuth = {
  plugin: {
    name: 'devAuth',
    register(server) {
      if (!config.get('devAuth.enabled')) return

      server.route([
        {
          method: 'GET',
          path: '/dev-auth/login',
          ...devAuthGetController
        },
        {
          method: 'POST',
          path: '/dev-auth/login',
          ...devAuthPostController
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
        if (request.yar.get('devAuthenticated')) {
          return h.continue
        }
        return h.redirect('/dev-auth/login').takeover()
      })
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
