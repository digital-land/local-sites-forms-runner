import { createHash, timingSafeEqual } from 'node:crypto'

import { config } from '~/src/config/config.js'

function safeEqual(a, b) {
  const hashA = createHash('sha256').update(a).digest()
  const hashB = createHash('sha256').update(b).digest()
  return timingSafeEqual(hashA, hashB)
}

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
    if (safeEqual(password, config.get('devAuth.password'))) {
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
