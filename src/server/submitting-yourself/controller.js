import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "What type of person or organisation are you submitting this site on behalf of?" page.
 *
 * RadiosField `behalfOfSomeoneElseType` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class SubmittingYourselfController extends withCustomValidationMessages(
  QuestionPageController
) {}
