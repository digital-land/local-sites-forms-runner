import { config } from '~/src/config/config.js'
import hapi from '@hapi/hapi'
import path from 'path'
import { health } from '~/src/server/health/index.js'
import { getCacheEngine } from '~/src/server/common/helpers/session-cache/cache-engine.js'
// import { createServer } from '~/src/server/index.js'
import { createLogger } from '~/src/server/common/helpers/logging/logger.js'

async function startServer() {
  let server
  const logger = createLogger()
  try {
    // server = await createServer()
    server = hapi.server({
      port: config.get('port'),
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
          name: config.get('session.cache.name'),
          engine: getCacheEngine(
            /** @type {Engine} */ (config.get('session.cache.engine'))
          )
        }
      ],
      state: {
        strictHeader: false
      }
    })
    await server.register([health])
    await server.start()

    logger.info('Server started successfully')
    logger.info(
      `Access your frontend on http://localhost:${config.get('port')}`
    )
  } catch (error) {
    logger.info('Server failed to start :(')
    logger.error(error)
  }

  return server
}

export { startServer }
