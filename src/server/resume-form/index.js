import {
  resumeFormController,
  resumeFormSubmitController,
  welcomeBackController
} from '~/src/server/resume-form/controller.js'

/**
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const resumeForm = {
  plugin: {
    name: 'resume-form',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/call-for-sites/resume-form/{id}',
          ...resumeFormController
        },
        {
          method: 'POST',
          path: '/call-for-sites/resume-form/{id}',
          ...resumeFormSubmitController
        },
        {
          method: 'GET',
          path: '/call-for-sites/resume-form-success/{id}',
          ...welcomeBackController
        }
      ])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
