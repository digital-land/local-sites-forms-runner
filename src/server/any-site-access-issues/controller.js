import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "Are there any access issues with the site?" page.
 *
 * YesNoField `anySiteAccessIssues` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class AnySiteAccessIssuesController extends withCustomValidationMessages(
  QuestionPageController
) {}
