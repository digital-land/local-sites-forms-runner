import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "What is their main connection to the site?" page.
 *
 * RadiosField `theirConnectionToSite` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class TheirMainConnectionToSiteController extends withCustomValidationMessages(
  QuestionPageController
) {}
