import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { NotifyClient } = require('notifications-node-client')
import { config } from '~/src/config/config.js'
import { createLogger } from '~/src/server/common/helpers/logging/logger.js'

const logger = createLogger()

/**
 * @param {string} email
 * @param {object} personalisation
 */
export async function sendSaveAndExitEmail(email, personalisation) {
  const apiKey = config.get('notify.apiKey')
  const templateId = config.get('notify.saveAndExitTemplateId')

  if (!apiKey || !templateId) {
    logger.warn('GOV.UK Notify not configured — skipping email send')
    return null
  }

  const client = new NotifyClient(apiKey)
  return client.sendEmail(templateId, email, { personalisation })
}
