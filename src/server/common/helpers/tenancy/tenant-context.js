import Boom from '@hapi/boom'

import { resolveTenant } from '~/src/server/common/helpers/tenancy/tenants.js'
import { getLpaBounds } from '~/src/server/common/services/lpa-boundary-service.js'

// The platform's health probe can hit the pod directly (see router.js —
// "do not remove!"), so its Host header may not match any configured
// tenant. It still gets request.app.tenant set when the host DOES resolve
// (the health response reports which tenant it landed on), it just isn't
// 404'd when it doesn't.
const TENANT_CHECK_EXEMPT_PATHS = new Set(['/health'])

/**
 * Resolves the tenant from the request's Host header and attaches it to
 * `request.app.tenant`, so route handlers and views can read per-tenant
 * styling/email/service-identity config instead of process.env. A Host
 * header that doesn't match any configured tenant gets a 404 rather than
 * default branding, except on the exempt paths above.
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const tenantContext = {
  plugin: {
    name: 'tenant-context',
    register(server) {
      server.ext('onRequest', (request, h) => {
        const tenant = resolveTenant(request.headers.host)
        request.app.tenant = tenant

        if (!tenant && !TENANT_CHECK_EXEMPT_PATHS.has(request.path)) {
          return Boom.notFound()
        }

        return h.continue
      })

      server.ext('onPreResponse', addLpaBounds)
    }
  }
}

/**
 * Adds the tenant LPA's bounding box to every rendered page's view context as
 * `lpaBounds`, for the maps to open on and stay within (see page.njk).
 * @param {Request} request
 * @param {ResponseToolkit} h
 */
export async function addLpaBounds(request, h) {
  const { response } = request
  const curie = request.app.tenant?.lpa?.boundaryCurie

  if (curie && 'variety' in response && response.variety === 'view') {
    const lpaBounds = await getLpaBounds(curie)
    if (lpaBounds) {
      const source = /** @type {{ context?: object }} */ (response.source)
      source.context = { ...source.context, lpaBounds }
    }
  }

  return h.continue
}

/**
 * @import { Request, ResponseToolkit, ServerRegisterPluginObject } from '@hapi/hapi'
 */
