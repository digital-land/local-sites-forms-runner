import { createMonthYearMessageController } from '~/src/server/common/helpers/month-year-validation-message-controller.js'

/**
 * "When do you expect the site to be ready for development?" page.
 */
export const SiteReadyForDevelopmentController =
  createMonthYearMessageController(
    'siteReadyForDevelopment',
    'Ready for development date'
  )
