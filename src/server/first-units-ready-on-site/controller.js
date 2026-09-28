import { createMonthYearMessageController } from '~/src/server/common/helpers/month-year-validation-message-controller.js'

/**
 * "When do you expect the first units to be ready on site?" page.
 */
export const FirstUnitsReadyOnSiteController = createMonthYearMessageController(
  'firstUnitsReadyOnSite',
  'First units ready date'
)
