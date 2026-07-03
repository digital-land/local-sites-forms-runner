import { QuestionPageController } from '@defra/forms-engine-plugin/controllers/index.js'

/**
 * "Our records show there are no constraints on your site" page.
 *
 * YesNoField `noConstraints` ("Do you know of any constraints on your site?"):
 * - Yes (true)  -> /explain-constraints (then on to site usage)
 * - No  (false) -> /what-is-site-currently-used-for
 *
 * Overriding getNextPath integrates with the V2 relevance walk so the target
 * page renders (it becomes part of context.relevantPages). Field validation,
 * state persistence and save-and-exit stay on the engine's default POST.
 */
export class NoConstraintsController extends QuestionPageController {
  getNextPath(context) {
    const answer = context.evaluationState?.noConstraints
    if (answer === true) {
      return '/explain-constraints'
    }
    if (answer === false) {
      return '/what-is-site-currently-used-for'
    }
    return super.getNextPath(context)
  }

  /**
   * This page is reached via a redirect from the constraints list rather than the
   * relevance walk, so `context.paths` has no prior entry and the default back
   * link is missing/wrong. Point Back at the site-location page (ticket 63).
   */
  getBackLink() {
    return { text: 'Back', href: '/call-for-sites/find-the-new-site' }
  }
}
