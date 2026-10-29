import { adminAccessController } from './controller.js'
/**
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const manageAccess = {
  plugin: {
    name: 'manageAccess',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/manage-access',
          ...adminAccessController
        }
      ])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
