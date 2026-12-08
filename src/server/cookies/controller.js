/**
 * @satisfies {Partial<ServerRoute>}
 */
export const cookiesController = {
  handler(_request, h) {
    return h.view('cookies/index', {
      pageTitle: 'Cookies on Submit a site for the local plan',
      heading: 'Cookies on Submit a site for the local plan'
    })
  }
}

/**
 * @import { ServerRoute } from '@hapi/hapi'
 */
