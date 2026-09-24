import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "What is the site currently used for?" page.
 *
 * CheckboxesField `currentSiteUsage` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class SiteCurrentlyUsedForController extends withCustomValidationMessages(
  QuestionPageController
) {}
