import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "Is there existing vehicle access to and from the public highway?" page.
 *
 * RadiosField `existingVehicleAccess` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class ExistingVehicleAccessToSiteController extends withCustomValidationMessages(
  QuestionPageController
) {}
