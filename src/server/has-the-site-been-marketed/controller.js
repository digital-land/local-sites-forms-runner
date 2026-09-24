import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "Has the site been marketed?" page.
 *
 * YesNoField `hasTheSiteBeenMarketed` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class HasTheSiteBeenMarketedController extends withCustomValidationMessages(
  QuestionPageController
) {}
