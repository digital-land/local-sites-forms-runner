import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

/**
 * The "How do you want to select your site boundary?" choice page.
 * Standard radios page, but the submit button reads "Find address".
 */
export class BoundarySelectController extends QuestionPageController {
  getViewModel(request, context, translator) {
    const viewModel = super.getViewModel(request, context, translator)
    viewModel.submitButtonText = 'Find address'
    return viewModel
  }
}
