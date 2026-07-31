import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

/**
 * "Tell us about the other constraints and how you will mitigate them" page.
 *
 * Reached from /no-constraints when the user answered Yes. After submitting the
 * explanation the user proceeds to /what-is-site-currently-used-for.
 */
export class ExplainConstraintsController extends QuestionPageController {
  getNextPath() {
    return '/what-is-site-currently-used-for'
  }
}
