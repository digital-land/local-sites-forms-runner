import { loadFixture } from './fixtures.js'

import { BASE_URL } from '../test-support/target.js'

// Allow localhost or deployed environment (Dev)
const ALLOWED_HOSTS = ['localhost', '127.0.0.1', new URL(BASE_URL).hostname]

/**
 * Mock map requests to Ordnance Survey for E2E tests.
 *
 * The app forwards map requests to OS, so we intercept them in the
 * browser and return fake responses.
 *
 * Tiles and fonts are returned empty, so the map looks blank, but drawing on
 * the map still works.
 * @param {Page} page
 */
export async function mockMapRequests(page) {
  // Map details and fonts
  await page.route(
    (url) => url.pathname === '/api/map-proxy',
    (route) => {
      const osUrl =
        new URL(route.request().url()).searchParams.get('path') ?? ''

      if (osUrl.endsWith('/maps/vector/v1/vts')) {
        return route.fulfill({
          json: loadFixture('os-maps', 'vector-tile-source')
        })
      }

      if (osUrl.includes('/resources/fonts/')) {
        return route.fulfill({
          body: '',
          contentType: 'application/x-protobuf'
        })
      }

      console.warn(`[browser-routes] No mock for map request ${osUrl}`)
      return route.fulfill({ status: 501 })
    }
  )

  // Map tiles
  await page.route(
    (url) => url.pathname.startsWith('/api/tile/'),
    (route) =>
      route.fulfill({ body: '', contentType: 'application/x-protobuf' })
  )

  // Map search box (OS Names API)
  await page.route(
    (url) => url.pathname === '/api/geocode-proxy',
    (route) => route.fulfill({ json: loadFixture('os-names', 'find') })
  )
}

/**
 * Prevent the browser from making requests to anything except our own site.
 * Any blocked URLs are added to `blockedUrls` so the test can fail if needed.
 * @param {Page} page
 * @param {string[]} blockedUrls
 */
export async function blockExternalRequests(page, blockedUrls) {
  await page.route(
    (url) => !ALLOWED_HOSTS.includes(url.hostname),
    (route) => {
      blockedUrls.push(route.request().url())
      return route.abort()
    }
  )
}

/**
 * @import { Page } from '@playwright/test'
 */
