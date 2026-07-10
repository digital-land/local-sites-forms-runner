import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

/**
 * "Explain what these constraints are and how you plan to deal with them" page.
 *
 * Reached from /no-constraints when the user answered Yes. After submitting the
 * explanation the user proceeds to /what-is-site-currently-used-for.
 */
export class ExplainConstraintsController extends QuestionPageController {
  getNextPath() {
    return '/what-is-site-currently-used-for'
  }
}
