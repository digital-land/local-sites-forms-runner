import {
  saveAndExitController,
  saveAndExitSubmitController
} from '~/src/server/save-and-exit/controller.js'

/**
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const saveAndExit = {
  plugin: {
    name: 'save-and-exit',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/call-for-sites/save-and-exit',
          ...saveAndExitController
        },
        {
          method: 'POST',
          path: '/call-for-sites/save-and-exit',
          ...saveAndExitSubmitController
        }
      ])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
