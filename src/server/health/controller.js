import { statusCodes } from '~/src/server/common/constants/status-codes.js'

/**
 * A generic health-check endpoint. Used by the platform to check if the service is up and handling requests.
 * @satisfies {Partial<ServerRoute>}
 */
export const healthController = {
  handler(request, h) {
    return h
      .response({
        message: 'success',
        tenant: request.app.tenant?.logoAltText ?? null
      })
      .code(statusCodes.ok)
  }
}

/**
 * @import { ServerRoute } from '@hapi/hapi'
 */
