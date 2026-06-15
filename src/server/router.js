import inert from '@hapi/inert'

import { health } from '~/src/server/health/index.js'
import { home } from '~/src/server/home/index.js'
import { resumeForm } from '~/src/server/resume-form/index.js'
import { saveProgress } from '~/src/server/save-progress/index.js'
import { serveStaticFiles } from '~/src/server/common/helpers/serve-static-files.js'

/**
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const router = {
  plugin: {
    name: 'router',
    async register(server) {
      await server.register([inert])

      // Health-check route. Used by platform to check if service is running, do not remove!
      await server.register([health])

      // Application specific routes, add your own routes here
      await server.register([home])

      // Save progress flow
      await server.register([saveProgress])

      // Resume form flow (email link landing page)
      await server.register([resumeForm])

      // Static assets
      await server.register([serveStaticFiles])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
