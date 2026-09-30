import { privacyNoticeController } from '~/src/server/privacy-notice/controller.js'

/**
 * Sets up the route for the privacy notice page.
 * These routes are registered in src/server/router.js.
 */

/**
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const privacyNotice = {
  plugin: {
    name: 'privacy-notice',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/privacy-notice',
          ...privacyNoticeController
        }
      ])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
