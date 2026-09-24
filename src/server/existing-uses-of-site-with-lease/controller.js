import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "Are there existing uses on this site with a lease?" page.
 *
 * RadiosField `existingUseOfSiteWithLease` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class ExistingUseOfSiteWithLeaseController extends withCustomValidationMessages(
  QuestionPageController
) {}
