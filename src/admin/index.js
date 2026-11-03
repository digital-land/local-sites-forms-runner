import path from 'path'
import crumb from '@hapi/crumb'
import hapi from '@hapi/hapi'
import yar from '@hapi/yar'

import { config } from '~/src/config/config.js'
import { closePostgresPool } from '~/src/admin/db/postgres-client.js'
import { adminNunjucksConfig } from '~/src/admin/nunjucks.js'
import { adminRouter } from '~/src/admin/router.js'
import { contentSecurityPolicy } from '~/src/server/common/helpers/content-security-policy.js'
import { requestLogger } from '~/src/server/common/helpers/logging/request-logger.js'
import { requestTracing } from '~/src/server/common/helpers/request-tracing.js'
import { catchAll } from '~/src/server/common/helpers/errors.js'
import { pulse } from '~/src/server/common/helpers/pulse.js'
import { getCacheEngine } from '~/src/server/common/helpers/session-cache/cache-engine.js'

const ADMIN_SESSION_CACHE = 'admin-session'

/**
 * Internal admin server. Runs in the same process as the public forms runner
 * but on its own port (ADMIN_PORT) with its own session and crumb cookies
 */
export async function createAdminServer() {
  if (!config.get('admin.email')) {
    throw new Error(
      'ADMIN_EMAIL is not configured. Set it to start the admin server.'
    )
  }

  const sessionConfig = config.get('session')

  const server = hapi.server({
    port: config.get('admin.port'),
    host: config.get('host'),
    routes: {
      validate: {
        options: {
          abortEarly: false
        }
      },
      files: {
        relativeTo: path.resolve(config.get('root'), '.public')
      },
      security: {
        hsts: {
          maxAge: 31536000,
          includeSubDomains: true,
          preload: false
        },
        xss: 'enabled',
        noSniff: true,
        xframe: true
      }
    },
    router: {
      stripTrailingSlash: true
    },
    cache: [
      {
        name: ADMIN_SESSION_CACHE,
        engine: getCacheEngine(
          /** @type {Engine} */ (sessionConfig.cache.engine)
        )
      }
    ],
    state: {
      strictHeader: false
    }
  })

  await server.register([
    contentSecurityPolicy,
    {
      plugin: crumb,
      options: { key: 'adminCrumb' }
    },
    requestLogger,
    requestTracing,
    pulse,
    {
      plugin: yar,
      options: {
        name: 'admin-session',
        cache: {
          cache: ADMIN_SESSION_CACHE,
          expiresIn: sessionConfig.cache.ttl
        },
        storeBlank: false,
        errorOnCacheNotReady: true,
        cookieOptions: {
          password: sessionConfig.cookie.password,
          ttl: sessionConfig.cookie.ttl,
          isSecure: sessionConfig.cookie.secure,
          isSameSite: 'Strict',
          clearInvalid: true
        }
      }
    },
    adminNunjucksConfig,
    adminRouter
  ])

  server.ext('onPreResponse', catchAll)
  server.ext('onPostStop', closePostgresPool)

  return server
}

/**
 * @import { Engine } from '~/src/server/common/helpers/session-cache/cache-engine.js'
 */
