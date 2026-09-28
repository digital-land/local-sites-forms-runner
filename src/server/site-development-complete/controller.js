import { createMonthYearMessageController } from '~/src/server/common/helpers/month-year-validation-message-controller.js'

/**
 * "When do you expect the development to be complete?" page.
 */
export const SiteDevelopmentCompleteController =
  createMonthYearMessageController(
    'siteDevelopmentComplete',
    'Development completion date'
  )
