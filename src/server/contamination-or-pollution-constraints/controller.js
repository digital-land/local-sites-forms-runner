import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "Does the site have any contamination or pollution constraints?" page.
 *
 * YesNoField `contaminationOrPollutionConstraints` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class ContaminationOrPollutionConstraintsController extends withCustomValidationMessages(
  QuestionPageController
) {}
