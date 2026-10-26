import { NotifyClient } from 'notifications-node-client'

import { config } from '~/src/config/config.js'
import { createLogger } from '~/src/server/common/helpers/logging/logger.js'

const logger = createLogger()

/**
 * @param {string} email
 * @param {object} personalisation
 * @param {string} templateId
 * @param {string} apiKey - per-tenant GOV.UK Notify API key, e.g. `tenant.notify.apiKey`
 */
export async function sendNotifyEmail(
  email,
  personalisation,
  templateId,
  apiKey
) {
  if (!apiKey || !templateId) {
    logger.warn('GOV.UK Notify not configured — skipping email send')
    return null
  }

  const notifyApiUrl = config.get('notifyApiUrl')
  const client = notifyApiUrl
    ? new NotifyClient(notifyApiUrl, apiKey)
    : new NotifyClient(apiKey)
  logger.info(`Sending email via Notify to ${email}`)
  return client.sendEmail(templateId, email, { personalisation })
}
