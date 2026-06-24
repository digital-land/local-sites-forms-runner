import path from 'path'
import { fileURLToPath } from 'node:url'
import plugin from '@defra/forms-engine-plugin'
import crumb from '@hapi/crumb'
import hapi from '@hapi/hapi'

import { config } from '~/src/config/config.js'
import { nunjucksConfig } from '~/src/config/nunjucks/nunjucks.js'
import { router } from './router.js'
import { requestLogger } from '~/src/server/common/helpers/logging/request-logger.js'
import { catchAll } from '~/src/server/common/helpers/errors.js'
import { secureContext } from '~/src/server/common/helpers/secure-context/index.js'
import { sessionCache } from '~/src/server/common/helpers/session-cache/session-cache.js'
import { getCacheEngine } from '~/src/server/common/helpers/session-cache/cache-engine.js'
import { pulse } from '~/src/server/common/helpers/pulse.js'
import { requestTracing } from '~/src/server/common/helpers/request-tracing.js'
import { setupProxy } from '~/src/server/common/helpers/proxy/setup-proxy.js'
import { saveUserAnswers } from './common/helpers/mongo-client.js'
import services from '~/src/server/forms-service.js'
import { context as viewContext } from '~/src/config/nunjucks/context/context.js'
import { ConstraintsPageController } from '~/src/server/constraints/controller.ts'
import { AddressLookupController } from '~/src/server/address-lookup/controller.js'
import { BoundarySelectController } from '~/src/server/boundary-select/controller.js'
import { FindTheNewSiteController } from '~/src/server/find-the-new-site/controller.js'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export async function createServer() {
  setupProxy()
  const server = hapi.server({
    port: config.get('port'),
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
  await server.register([
    crumb,
    requestLogger,
    requestTracing,
    secureContext,
    pulse,
    sessionCache,
    nunjucksConfig,
    router // Register all the controllers/routes defined in src/server/router.js
  ])

  // Register the forms-engine-plugin
  await server.register({
    plugin,
    options: {
      controllers: {
        ConstraintsPageController,
        AddressLookupController,
        BoundarySelectController,
        FindTheNewSiteController
      },
      baseUrl: `http://localhost:${config.get('port')}`,
      cache: config.get('session.cache.name'),
      nunjucks: {
        baseLayoutPath: 'layouts/page.njk',
        paths: [
          path.resolve(config.get('root'), 'node_modules/govuk-frontend/dist'),
          path.resolve(dirname, 'common/templates'),
          path.resolve(dirname, 'common/components')
        ]
      },
      viewContext,
      services,
      saveAndExit: async (request, h, context) => {
        const usersAnswers = context.state
        const referenceNumberKey = '$$__referenceNumber'
        const referenceNumber = usersAnswers?.[referenceNumberKey]

        console.log('Saving usersAnswers', usersAnswers)

        if (!referenceNumber) {
          const missingReferenceNumberMessage =
            'Unable to save usersAnswers: $$__referenceNumber not found in context.state'
          console.error(missingReferenceNumberMessage)
        } else {
          try {
            await saveUserAnswers(referenceNumber, usersAnswers)
            console.info(
              `Saved usersAnswers to MongoDB document _id=${referenceNumber}`
            )
          } catch (error) {
            console.error('Failed to save usersAnswers to MongoDB', error)
          }
        }

        return h.view('save-exit/index')
      },
      ordnanceSurveyApiKey: config.get('ordnanceSurveyApiKey'),
      ordnanceSurveyApiSecret: config.get('ordnanceSurveyApiSecret')
    }
  })

  server.ext('onPreResponse', catchAll)

  return server
}

/**
 * @import {Engine} from '~/src/server/common/helpers/session-cache/cache-engine.js'
 */
