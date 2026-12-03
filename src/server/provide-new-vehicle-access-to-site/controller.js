import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "Will you provide new vehicle access to the site?" page.
 *
 * Only shown when there is no existing vehicle access.
 * RadiosField `provideNewVehicleAccess` — only override needed is
 * respecting its customValidationMessage (see withCustomValidationMessages).
 */
export class ProvideNewVehicleAccessToSiteController extends withCustomValidationMessages(
  QuestionPageController
) {}
