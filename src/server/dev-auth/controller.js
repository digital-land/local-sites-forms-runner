import { config } from '~/src/config/config.js'

/**
 * @satisfies {Partial<ServerRoute>}
 */
export const devAuthGetController = {
  handler(request, h) {
    if (request.yar.get('devAuthenticated')) {
      return h.redirect('/')
    }
    return h.view('dev-auth/index', { pageTitle: 'Access restricted' })
  }
}

/**
 * @satisfies {Partial<ServerRoute>}
 */
export const devAuthPostController = {
  handler(request, h) {
    const { password } = /** @type {{ password: string }} */ (request.payload)
    if (password === config.get('devAuth.password')) {
      request.yar.set('devAuthenticated', true)
      return h.redirect('/')
    }
    return h.view('dev-auth/index', {
      pageTitle: 'Access restricted',
      errorList: [{ text: 'Incorrect password. Try again.' }]
    })
  }
}

/**
 * @import { ServerRoute } from '@hapi/hapi'
 */
