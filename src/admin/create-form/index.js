import { createFormController } from '~/src/admin/create-form/controller.js'

/**
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const createForm = {
  plugin: {
    name: 'createForm',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/create-form',
          ...createFormController
        }
      ])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
