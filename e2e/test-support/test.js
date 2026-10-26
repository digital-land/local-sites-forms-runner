import { test as base, expect } from '@playwright/test'

import {
  blockExternalRequests,
  mockMapRequests
} from '../mocks/browser-routes.js'

/**
 * Use this `test` instead of the one from '@playwright/test'.
 *
 * It fakes the map's requests, and fails the test if the browser tries to
 * call an outside website.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const blockedUrls = []
    await blockExternalRequests(page, blockedUrls)
    await mockMapRequests(page)

    await use(page)

    expect(blockedUrls, 'The browser tried to call external websites').toEqual(
      []
    )
  }
})

export { expect }
