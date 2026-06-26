import {
  saveProgressController,
  saveProgressSubmitController
} from '~/src/server/save-progress/controller.js'

/**
 * Sets up the routes used in the save-progress flow.
 * These routes are registered in src/server/router.js.
 */

/**
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const saveProgress = {
  plugin: {
    name: 'save-progress',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/save-progress',
          ...saveProgressController
        },
        {
          method: 'POST',
          path: '/save-progress',
          ...saveProgressSubmitController
        }
      ])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
