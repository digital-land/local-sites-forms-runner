import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

import { withCustomValidationMessages } from '~/src/server/common/helpers/custom-validation-message-controller.js'
import { isPlanningApiEnabled } from '~/src/server/constraints/controller.js'

/**
 * "Are you aware of any other constraints?" page, reached after the applicant has
 * answered every constraint found on their site and pressed Continue.
 *
 * YesNoField `anyOtherConstraints`. Routing is fully declarative via page
 * conditions + the V2 relevance walk (Yes makes `/explain-constraints` relevant;
 * No falls through to `/what-is-site-currently-used-for`), mirroring
 * NoConstraintsController. The only override needed is the back link.
 */
export class AwareOfOtherConstraintsController extends withCustomValidationMessages(
  QuestionPageController
) {
  /**
   * This page is reached via a redirect from the constraints list rather than the
   * relevance walk, so the default back link is missing/wrong. Point Back at the
   * constraints list.
   */
  getBackLink() {
    const href = isPlanningApiEnabled()
      ? '/call-for-sites/which-constraints-apply'
      : '/call-for-sites/find-the-new-site'
    return { text: 'Back', href }
  }
}
