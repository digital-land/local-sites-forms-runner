import { dashboardController } from '~/src/admin/dashboard/controller.js'

/**
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const dashboard = {
  plugin: {
    name: 'dashboard',
    register(server) {
      server.route([
        {
          method: 'GET',
          path: '/',
          ...dashboardController
        }
      ])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
