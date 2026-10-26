import { randomUUID } from 'node:crypto'

import { MOCK_SERVER_URL } from '../mocks/settings.js'

/**
 * Make an email address that no other test uses.
 *
 * Tests run at the same time and share one mock server, so each test needs
 * its own address to only see its own emails.
 */
export function uniqueEmail() {
  return `e2e-${randomUUID()}@example.com`
}

/**
 * Get the emails the app has sent to an address.
 * @param {APIRequestContext} request - Playwright's `request` fixture
 * @param {string} emailAddress
 * @returns {Promise<SentEmail[]>}
 */
export async function getSentEmails(request, emailAddress) {
  const response = await request.get(`${MOCK_SERVER_URL}/notify/sent-emails`, {
    params: { to: emailAddress }
  })
  return response.json()
}

/**
 * @typedef {object} SentEmail
 * @property {string} to
 * @property {string} templateId
 * @property {Record<string, string>} personalisation
 */

/**
 * @import { APIRequestContext } from '@playwright/test'
 */
