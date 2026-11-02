import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "Which best describes you or your organisation?" page.
 *
 * RadiosField `describesYou` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class ConnectionToSiteController extends withCustomValidationMessages(
  QuestionPageController
) {}
