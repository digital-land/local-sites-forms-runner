import { fileURLToPath } from 'node:url'
import path from 'path'
import nunjucks from 'nunjucks'
import hapiVision from '@hapi/vision'

import { config } from '~/src/config/config.js'
import { context as publicContext } from '~/src/config/nunjucks/context/context.js'
import * as globals from '~/src/config/nunjucks/globals.js'

const dirname = path.dirname(fileURLToPath(import.meta.url))

const nunjucksEnvironment = nunjucks.configure(
  [
    path.resolve(config.get('root'), 'node_modules/govuk-frontend/dist'),
    path.resolve(dirname, 'common/templates')
  ],
  {
    autoescape: true,
    throwOnUndefined: false,
    trimBlocks: true,
    lstripBlocks: true,
    watch: config.get('nunjucks.watch'),
    noCache: config.get('nunjucks.noCache')
  }
)

Object.entries(globals).forEach(([name, global]) => {
  nunjucksEnvironment.addGlobal(name, global)
})

/**
 * @param {Request} [request]
 */
function isSignedIn(request) {
  try {
    return Boolean(request?.yar?.get('adminAuthenticated'))
  } catch {
    return false
  }
}

/**
 * @param {Request} [request]
 */
export function context(request) {
  const publicView = publicContext(request)
  return {
    assetPath: publicView.assetPath,
    cspNonce: publicView.cspNonce,
    /** @param {string} asset */
    getAssetPath: (asset) => publicView.getAssetPath(asset),
    serviceName: 'Create a call for sites form',
    councilName: publicView.lpaName,
    isAuthenticated: isSignedIn(request),
    currentPath: request?.path
  }
}

/**
 * @satisfies {ServerRegisterPluginObject<ServerViewsConfiguration>}
 */
export const adminNunjucksConfig = {
  plugin: hapiVision,
  options: {
    engines: {
      njk: {
        /**
         * @param {string} src
         * @param {{ environment: typeof nunjucksEnvironment }} options
         * @returns {(options: ReturnType<typeof context>) => string}
         */
        compile(src, options) {
          const template = nunjucks.compile(src, options.environment)
          return (ctx) => template.render(ctx)
        }
      }
    },
    compileOptions: {
      environment: nunjucksEnvironment
    },
    relativeTo: dirname,
    path: '.',
    isCached: config.get('isProduction'),
    context
  }
}

/**
 * @import { Request, ServerRegisterPluginObject } from '@hapi/hapi'
 * @import { ServerViewsConfiguration } from '@hapi/vision'
 */
