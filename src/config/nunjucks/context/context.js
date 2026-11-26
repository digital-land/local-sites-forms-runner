import path from 'node:path'
import { readFileSync } from 'node:fs'

import { config } from '~/src/config/config.js'
import { createLogger } from '~/src/server/common/helpers/logging/logger.js'
import { resolveTenant } from '~/src/server/common/helpers/tenancy/tenants.js'

const logger = createLogger()
const assetPath = config.get('assetPath')
const manifestPath = path.join(
  config.get('root'),
  '.public/assets-manifest.json'
)

/** @type {Record<string, string> | undefined} */
let webpackManifest

/**
 * @param {Request} [request]
 */
export function context(request) {
  if (!webpackManifest) {
    try {
      webpackManifest = JSON.parse(readFileSync(manifestPath, 'utf-8'))
    } catch {
      logger.error(`Webpack ${path.basename(manifestPath)} not found`)
    }
  }

  const tenant = request?.app?.tenant ?? resolveTenant(undefined)

  return {
    assetPath: `${assetPath}/assets`,
    cspNonce: request?.app?.cspNonce,
    serviceName: tenant.serviceName,
    serviceUrl: '/',
    adminUrl: config.get('admin.url'),
    phase: tenant.phase,
    feedbackEmail: tenant.feedbackEmail,
    logoFilename: tenant.logoFilename,
    logoAltText: tenant.logoAltText,
    lpaName: tenant.lpa.name,
    lpaEmail: tenant.lpa.email,
    brandColourPrimary: tenant.brandColourPrimary,
    brandColourSecondary: tenant.brandColourSecondary,
    brandColourBackground: tenant.brandColourBackground,
    breadcrumbs: [],
    navigation: [],

    /**
     * @param {string} asset
     */
    getAssetPath(asset) {
      const webpackAssetPath = webpackManifest?.[asset]
      return `${assetPath}/${webpackAssetPath ?? asset}`
    }
  }
}

/**
 * @import { Request } from '@hapi/hapi'
 */
