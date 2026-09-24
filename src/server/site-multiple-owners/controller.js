import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "Does the site have multiple land owners?" page.
 *
 * RadiosField `siteMultipleOwners` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class SiteMultipleOwnersController extends withCustomValidationMessages(
  QuestionPageController
) {}
