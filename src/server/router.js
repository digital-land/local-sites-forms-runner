import inert from '@hapi/inert'

import { health } from '~/src/server/health/index.js'
import { home } from '~/src/server/home/index.js'
import { privacyNotice } from '~/src/server/privacy-notice/index.js'
import { cookies } from '~/src/server/cookies/index.js'
import { resume } from '~/src/server/resume/index.js'
import { saveAndExit } from '~/src/server/save-and-exit/index.js'
import { exportPlugin } from '~/src/server/export/index.js'
import { devAuth } from '~/src/server/dev-auth/index.js'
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

      // Dev environment password protection (toggle with DEV_AUTH_ENABLED env var)
      await server.register([devAuth])

      // Application specific routes, add your own routes here
      await server.register([home])

      // Privacy notice page
      await server.register([privacyNotice])

      // Cookies page
      await server.register([cookies])

      // Save and exit flow
      await server.register([saveAndExit])

      // CSV export for saved answers
      await server.register([exportPlugin])

      // Resume form flow (email link landing page)
      await server.register([resume])

      // Static assets
      await server.register([serveStaticFiles])
    }
  }
}

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
