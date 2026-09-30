/**
 * @satisfies {Partial<ServerRoute>}
 */
export const privacyNoticeController = {
  handler(_request, h) {
    return h.view('privacy-notice/index', {
      pageTitle: 'Privacy policy for Submit a Site',
      heading: 'Privacy policy for Submit a Site'
    })
  }
}

/**
 * @import { ServerRoute } from '@hapi/hapi'
 */
