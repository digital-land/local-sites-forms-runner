import { createRequire } from 'node:module'
import { config } from '~/src/config/config.js'
import { createLogger } from '~/src/server/common/helpers/logging/logger.js'

const require = createRequire(import.meta.url)
const { NotifyClient } = require('notifications-node-client')

const logger = createLogger()

/**
 * @param {string} email
 * @param {object} personalisation
 */
export async function sendNotifyEmail(email, personalisation, templateId) {
  const apiKey = config.get('notify.localSites.apiKey')

  if (!apiKey || !templateId) {
    logger.warn('GOV.UK Notify not configured — skipping email send')
    return null
  }

  const client = new NotifyClient(apiKey)
  logger.info(`Sending email via Notify to ${email}`)
  return client.sendEmail(templateId, email, { personalisation })
}
