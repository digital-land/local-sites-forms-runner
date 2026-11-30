import { statusCodes } from '~/src/server/common/constants/status-codes.js'

export const startPath = '/call-for-sites/on-behalf-of-someone-else'

/**
 * Ensure base route redirects users to the
 * '/call-for-sites/on-behalf-of-someone-else' as the entry point.
 *
 * These routes are registered in src/server/router.js.
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const home = {
  plugin: {
    name: 'home',
    register(server) {
      server.route({
        method: 'GET',
        path: '/',
        handler(_request, h) {
          return h.redirect(startPath).code(statusCodes.movedPermanently)
        }
      })
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
