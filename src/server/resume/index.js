import {
  resumeController,
  resumeSubmitController,
  welcomeBackController
} from '~/src/server/resume/controller.js'

/**
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const resume = {
  plugin: {
    name: 'resume',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/call-for-sites/resume',
          ...resumeController
        },
        {
          method: 'POST',
          path: '/call-for-sites/resume',
          ...resumeSubmitController
        },
        {
          method: 'GET',
          path: '/call-for-sites/resume/success',
          ...welcomeBackController
        }
      ])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
