import { createMonthYearMessageController } from '~/src/server/common/helpers/month-year-validation-message-controller.js'

/**
 * "When are tenants expected to move out of the site?" page.
 */
export const TenantsMoveOutController = createMonthYearMessageController(
  'tenantsMoveOut',
  'Move out date',
  { emptyText: 'Enter the date tenants are expected to move out' }
)
