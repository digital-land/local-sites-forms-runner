import { createMonthYearMessageController } from '~/src/server/common/helpers/month-year-validation-message-controller.js'

/**
 * "When do the current leases expire?" page.
 */
export const CurrentLeasesExpireController = createMonthYearMessageController(
  'currentLeasesExpire',
  'Lease expiry date',
  { emptyText: 'Enter the date the current leases expire' }
)
