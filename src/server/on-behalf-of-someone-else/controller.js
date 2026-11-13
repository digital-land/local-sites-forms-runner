import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'
import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'

/**
 * "Are you submitting this site on behalf of someone else?" page.
 *
 * Supporting text and the "More information" details sit above the radios. The
 * engine only promotes a question to the page heading when its field is the
 * first component, so with content in front it renders the page title as the
 * h1 and repeats the question in the fieldset legend. Keep the legend for
 * screen readers, but hide it visually so the question is not shown twice.
 */
export class OnBehalfOfSomeoneElseController extends withCustomValidationMessages(
  QuestionPageController
) {
  getViewModel(request, context, translator) {
    const viewModel = super.getViewModel(request, context, translator)

    const legend = viewModel.components?.find(
      ({ isFormComponent }) => isFormComponent
    )?.model?.fieldset?.legend

    if (legend) {
      legend.classes = 'govuk-visually-hidden'
    }

    return viewModel
  }
}
