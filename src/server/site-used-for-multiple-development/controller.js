import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "Is the site used for multiple developments?" page.
 *
 * CheckboxesField `currentSiteUsage` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class SiteUsedForMultipleDevelopmentsController extends withCustomValidationMessages(
  QuestionPageController
) {}
