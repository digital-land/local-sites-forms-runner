import inert from '@hapi/inert'

import { health } from '~/src/server/health/index.js'
import { serveStaticFiles } from '~/src/server/common/helpers/serve-static-files.js'
import { adminAuth } from '~/src/admin/auth/index.js'
import { dashboard } from '~/src/admin/dashboard/index.js'
import { createForm } from '~/src/admin/create-form/index.js'
import { manageAccess } from '~/src/admin/manage-access/index.js'

/**
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const adminRouter = {
  plugin: {
    name: 'adminRouter',
    async register(server) {
      await server.register([inert])

      // Health-check route. Used by platform to check if service is running, do not remove!
      await server.register([health])

      // Password gate for every admin screen (see auth/index.js for bypasses)
      await server.register([adminAuth])

      await server.register([dashboard])

      await server.register([createForm])

      // Manage Access
      await server.register([manageAccess])

      // Static assets
      await server.register([serveStaticFiles])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
