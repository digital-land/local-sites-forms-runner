import { loadFixture } from '../fixtures.js'

// Stores every email the app has attempted to send since the mock server started.
const sentEmails = []

/**
 * A mock version of the GOV.UK Notify API used to send emails.
 * Real API: https://api.notifications.service.gov.uk
 *
 * This mock does not send any real emails. Instead, it records the emails that
 * were requested so tests can inspect what the app tried to send.
 * @satisfies {ServerRegisterPluginObject<void>}
 */
export const notify = {
  plugin: {
    name: 'mock-notify',
    register(server) {
      server.route([
        {
          method: 'POST',
          path: '/v2/notifications/email',
          handler: (request, h) => {
            const payload = /** @type {NotifyEmailPayload} */ (request.payload)

            sentEmails.push({
              to: payload.email_address,
              templateId: payload.template_id,
              personalisation: payload.personalisation ?? {}
            })

            return h.response(loadFixture('notify', 'send-email')).code(201)
          }
        },
        {
          // For tests only: return all emails sent to a specific address.
          // Example: GET /notify/sent-emails?to=someone@example.com
          method: 'GET',
          path: '/sent-emails',
          handler: (request) =>
            sentEmails.filter((email) => email.to === request.query.to)
        }
      ])
    }
  }
}

/**
 * @typedef {object} NotifyEmailPayload
 * @property {string} email_address
 * @property {string} template_id
 * @property {Record<string, string>} [personalisation]
 */

/**
 * @import { ServerRegisterPluginObject } from '@hapi/hapi'
 */
