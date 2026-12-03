import path from 'path'
import { fileURLToPath } from 'node:url'
import plugin from '@defra/forms-engine-plugin'
import crumb from '@hapi/crumb'
import hapi from '@hapi/hapi'

import { config } from '~/src/config/config.js'
import { nunjucksConfig } from '~/src/config/nunjucks/nunjucks.js'
import { tenantContext } from '~/src/server/common/helpers/tenancy/tenant-context.js'
import { contentSecurityPolicy } from '~/src/server/common/helpers/content-security-policy.js'
import { router } from './router.js'
import { requestLogger } from '~/src/server/common/helpers/logging/request-logger.js'
import { catchAll } from '~/src/server/common/helpers/errors.js'
import { secureContext } from '~/src/server/common/helpers/secure-context/index.js'
import { sessionCache } from '~/src/server/common/helpers/session-cache/session-cache.js'
import { getCacheEngine } from '~/src/server/common/helpers/session-cache/cache-engine.js'
import { pulse } from '~/src/server/common/helpers/pulse.js'
import { requestTracing } from '~/src/server/common/helpers/request-tracing.js'
import { setupProxy } from '~/src/server/common/helpers/proxy/setup-proxy.js'
import services from '~/src/server/forms-service.js'
import { context as viewContext } from '~/src/config/nunjucks/context/context.js'
import { ConstraintsPageController } from '~/src/server/constraints/controller.js'
import { ConstraintQuestionController } from '~/src/server/constraints/question-controller.js'
import { ConstraintMitigationController } from '~/src/server/constraints/mitigation-controller.js'
import { NoConstraintsController } from '~/src/server/no-constraints/controller.js'
import { AwareOfOtherConstraintsController } from '~/src/server/aware-of-any-other-constraints/controller.js'
import { ExistingUseOfSiteWithLeaseController } from '~/src/server/existing-uses-of-site-with-lease/controller.js'
import { CurrentLeasesExpireController } from '~/src/server/current-leases-expire/controller.js'
import { TenantsMoveOutController } from '~/src/server/tenants-move-out/controller.js'
import { SiteUsedForMultipleDevelopmentsController } from '~/src/server/site-used-for-multiple-development/controller.js'
import { SiteCurrentlyUsedForController } from '~/src/server/site-currently-used-for/controller.js'
import { SiteMultipleOwnersController } from '~/src/server/site-multiple-owners/controller.js'
import { AnySiteAccessIssuesController } from '~/src/server/any-site-access-issues/controller.js'
import { ExistingVehicleAccessToSiteController } from '~/src/server/existing-vehicle-access-to-site/controller.js'
import { ProvideNewVehicleAccessToSiteController } from '~/src/server/provide-new-vehicle-access-to-site/controller.js'
import { ContaminationOrPollutionConstraintsController } from '~/src/server/contamination-or-pollution-constraints/controller.js'
import { HasTheSiteBeenMarketedController } from '~/src/server/has-the-site-been-marketed/controller.js'
import { ExplainConstraintsController } from '~/src/server/explain-constraints/controller.js'
import { AddressLookupController } from '~/src/server/address-lookup/controller.js'
import { BoundarySelectController } from '~/src/server/boundary-select/controller.js'
import { FindTheNewSiteController } from '~/src/server/find-the-new-site/controller.js'
import { OnBehalfOfSomeoneElseController } from '~/src/server/on-behalf-of-someone-else/controller.js'
import { SiteReadyForDevelopmentController } from '~/src/server/site-ready-for-development/controller.js'
import { FirstUnitsReadyOnSiteController } from '~/src/server/first-units-ready-on-site/controller.js'
import { SiteDevelopmentCompleteController } from '~/src/server/site-development-complete/controller.js'
import { CheckYourAnswersController } from '~/src/server/summary/controller.js'
import { SubmittingYourselfController } from '~/src/server/submitting-yourself/controller.js'
import { TheirMainConnectionToSiteController } from '~/src/server/their-main-connection-to-site/controller.js'
import { DescribesYouController } from '~/src/server/describes-you/controller.js'
import { ConnectionToSiteController } from './connection-to-site/controller.js'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export async function createServer() {
  setupProxy()
  const server = hapi.server({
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
  await server.register([
    tenantContext,
    contentSecurityPolicy,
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
        ConstraintQuestionController,
        ConstraintMitigationController,
        NoConstraintsController,
        AwareOfOtherConstraintsController,
        ExistingUseOfSiteWithLeaseController,
        CurrentLeasesExpireController,
        TenantsMoveOutController,
        ExplainConstraintsController,
        AddressLookupController,
        BoundarySelectController,
        FindTheNewSiteController,
        OnBehalfOfSomeoneElseController,
        SiteCurrentlyUsedForController,
        SiteUsedForMultipleDevelopmentsController,
        SiteMultipleOwnersController,
        AnySiteAccessIssuesController,
        ExistingVehicleAccessToSiteController,
        ProvideNewVehicleAccessToSiteController,
        ContaminationOrPollutionConstraintsController,
        HasTheSiteBeenMarketedController,
        SiteReadyForDevelopmentController,
        FirstUnitsReadyOnSiteController,
        SiteDevelopmentCompleteController,
        CheckYourAnswersController,
        SubmittingYourselfController,
        TheirMainConnectionToSiteController,
        DescribesYouController,
        ConnectionToSiteController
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
      onRequest: (request, h, context) => {
        // The engine's V2 relevance guard bounces a premature summary request
        // to the first unanswered page but drops the check-your-answers intent
        // on the way (its returnUrl logic keys off the V1 `next` arrays, which
        // are always empty in V2 definitions). Reattach it here: answering the
        // missing question then returns the user straight to the summary, which
        // repeats the bounce until the form is complete.
        const requestedPath = `/${request.params.path ?? ''}`
        if (
          request.method !== 'get' ||
          requestedPath !== '/summary' ||
          context.isForceAccess
        ) {
          return h.continue
        }

        const summaryPage = request.app.model?.pageMap.get('/summary')
        const relevantPath = context.paths.at(-1)
        if (!summaryPage || !relevantPath || relevantPath === '/summary') {
          return h.continue
        }

        const returnUrl = encodeURIComponent(summaryPage.getHref('/summary'))
        return h.redirect(
          `${summaryPage.getHref(relevantPath)}?returnUrl=${returnUrl}`
        )
      },
      saveAndExit: async (request, h, context) => {
        // Persist the current form answers and remember the page the user came
        // from so the standalone save-progress flow can save them and offer a
        // Cancel link.
        //
        // The forms engine skips validation for the "save-and-exit" action and,
        // as a side effect, never merges the current page's submitted answers
        // into `context.state`. Without the merge below, anything the user typed
        // on the page they were on when they clicked "Save and exit" would be
        // lost. So we map the raw payload to form state and merge it in before
        // saving, mirroring what the engine does for a normal page submission.
        const model = request.app.model
        const page = model?.pages.find(
          ({ path }) => path === `/${request.params.path ?? ''}`
        )

        let state = context.state

        if (
          page?.collection &&
          request.payload &&
          typeof request.payload === 'object'
        ) {
          const { value } = page.collection.validate(request.payload)
          const update = page.collection.getStateFromValidForm(value)
          state = { ...context.state, ...update }

          const cacheService =
            request.server.plugins['forms-engine-plugin']?.cacheService

          if (cacheService) {
            await cacheService.setState(request, state)
          }
        }

        // The save-and-exit action is posted to the form page the user is
        // currently on, so request.path is that page. Use it as the Cancel
        // return URL rather than the referer, which is unreliable.
        request.yar.set('saveProgress', {
          state,
          returnUrl: request.path ?? '/',
          refNumber: context.state?.$$__referenceNumber ?? null
        })

        return h.redirect('/call-for-sites/save-and-exit')
      },
      ordnanceSurveyApiKey: config.get('ordnanceSurveyApiKey'),
      ordnanceSurveyApiSecret: config.get('ordnanceSurveyApiSecret')
    }
  })

  server.ext('onPreResponse', catchAll)

  server.ext('onPreHandler', async (request, h) => {
    const pendingFormState = request.yar.get('pendingFormState')
    if (pendingFormState && request.params.slug) {
      request.yar.clear('pendingFormState')
      request.yar.clear('pendingReturnUrl')
      try {
        const cacheService =
          request.server.plugins['forms-engine-plugin']?.cacheService
        if (!cacheService) {
          request.logger.error('cacheService not found on forms-engine-plugin')
        } else {
          await cacheService.setState(request, pendingFormState)
          request.logger.info('Form state restored from save-and-exit record')
        }
      } catch (error) {
        request.logger.error(error, 'Failed to restore form state on resume')
      }
    }
    return h.continue
  })

  return server
}

/**
 * @import {Engine} from '~/src/server/common/helpers/session-cache/cache-engine.js'
 */
