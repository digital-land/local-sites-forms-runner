import { createHash, timingSafeEqual } from 'node:crypto'

import { config } from '~/src/config/config.js'
import { statusCodes } from '~/src/server/common/constants/status-codes.js'

function safeEqual(a, b) {
  const hashA = createHash('sha256').update(a).digest()
  const hashB = createHash('sha256').update(b).digest()
  return timingSafeEqual(hashA, hashB)
}

/**
 * The untrusted `next` value is used only as a lookup key into a fixed
 * allowlist of admin pages.
 * Add an entry here when adding an admin page
 */
const NEXT_DESTINATIONS = new Map([
  ['/', '/'],
  ['/create-form', '/create-form'],
  ['/manage-access', '/manage-access']
])

/**
 * @param {unknown} next
 * @returns {string}
 */
export function safeNextPath(next) {
  if (typeof next !== 'string') {
    return '/'
  }
  return NEXT_DESTINATIONS.get(next) ?? '/'
}

/**
 * @satisfies {Partial<ServerRoute>}
 */
export const loginGetController = {
  handler(request, h) {
    const next = safeNextPath(request.query.next)
    if (request.yar.get('adminAuthenticated')) {
      return h.redirect(next)
    }
    return h.view('auth/login', { pageTitle: 'Sign in', next })
  }
}

/**
 * @satisfies {Partial<ServerRoute>}
 */
export const loginPostController = {
  handler(request, h) {
    const { email = '', next } =
      /** @type {{ email?: string, next?: string }} */ (request.payload ?? {})
    const nextPath = safeNextPath(next)

    if (safeEqual(email, config.get('admin.email'))) {
      // New session on sign-in so a pre-login session id can't be reused
      request.yar.reset()
      request.yar.set('adminAuthenticated', true)
      return h.redirect(nextPath)
    }

    request.logger.warn('Failed admin sign-in attempt')
    return h
      .view('auth/login', {
        pageTitle: 'Sign in',
        next: nextPath,
        errorList: [{ text: 'Incorrect email. Try again.', href: '#email' }]
      })
      .code(statusCodes.unauthorized)
  }
}

/**
 * @satisfies {Partial<ServerRoute>}
 */
export const logoutPostController = {
  handler(request, h) {
    request.yar.reset()
    return h.redirect('/login')
  }
}

/**
 * @import { ServerRoute } from '@hapi/hapi'
 */
