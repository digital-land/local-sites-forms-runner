import { test as base, expect } from '@playwright/test'

import {
  blockExternalRequests,
  mockMapRequests
} from '../mocks/browser-routes.js'
import { isRemote } from './target.js'

/**
 * Use this `test` instead of the one from '@playwright/test'.
 *
 * It fakes the map's requests locally and uses the real map on deployed
 * environments.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const blockedUrls = []
    await blockExternalRequests(page, blockedUrls)
    if (!isRemote) {
      await mockMapRequests(page)
    }

    await use(page)

    expect(blockedUrls, 'The browser tried to call external websites').toEqual(
      []
    )
  }
})

export { expect }
